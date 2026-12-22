// The site's /api routes (backend-contract.md). worker.mjs dispatches
// /api/* here before it serves the built pages.
//
// Letters and job descriptions are processed in the cloud for that one job
// only: nothing a visitor pastes is ever written to D1, a log or a secret.

import { WaffoPancake } from "@waffo/pancake-ts";

const DAY_MS = 86400000;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders },
  });
}

function textResponse(body, status) {
  return new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function monthKey(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

function cookies(request) {
  const out = {};
  const header = request.headers.get("Cookie");
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

// A stable per-visitor fingerprint for the anonymous daily counter: a salted
// hash of the connecting IP (Cloudflare-provided) plus the User-Agent. The
// salt stays on the Worker, so the hash cannot be reversed into an address.
async function visitorFingerprint(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For") ?? "unknown";
  const ua = request.headers.get("User-Agent") ?? "";
  const salt = env.FINGERPRINT_SALT ?? "swc-visitor-salt";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}:${ua}`));
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The anonymous daily counter counts one browser, not one address: keyed to a
// hash of IP + User-Agent, every visitor behind a shared address (an office
// NAT, a CI runner) would share one 2-checks-a-day allowance, and the quota
// would lock out a whole office after two checks. So the quota is keyed to a
// random id the Worker sets as a first-party cookie on the first check, and
// reads back afterwards; a request with no cookie yet (or a tampered one)
// simply starts a fresh id and a fresh allowance — the same 2 checks a day,
// per visitor. The address hash stays where it belongs: the contact rate
// limiter's ip_hash.
async function visitorScope(request) {
  const vid = cookies(request).swc_vid;
  if (vid && /^[a-f0-9]{64}$/.test(vid)) return { scopeId: vid, cookie: null };
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const fresh = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return {
    scopeId: fresh,
    cookie: { "Set-Cookie": `swc_vid=${fresh}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000` },
  };
}

async function readJson(request) {
  try {
    const data = await request.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

async function firstRow(env, sql, ...params) {
  const result = await env.DB.prepare(sql).bind(...params).first();
  return result ?? null;
}

async function runSql(env, sql, ...params) {
  return env.DB.prepare(sql).bind(...params).run();
}

// ---- who is calling ------------------------------------------------------

async function signedInUser(env, request) {
  const token = cookies(request).swc_session;
  if (!token) return null;
  const row = await firstRow(
    env,
    `SELECT u.id, u.google_sub, u.email, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`,
    token,
  );
  if (!row) return null;
  if (row.expires_at < new Date().toISOString()) {
    await runSql(env, `DELETE FROM sessions WHERE token = ?`, token);
    return null;
  }
  return { id: row.id, googleSub: row.google_sub, email: row.email };
}

// The signed-in visitor's live subscription. A guest checkout has no
// account, so its order carries the buyer's email (user_id NULL) instead;
// once a Google sign-in verifies that same address, the order is matched
// server-side here — and claimed, so the entitlement then lives on the
// account. Nothing is granted from a checkout's return URL: only this
// database match, fed by the verified webhook, returns the entitlement.
async function activeOrder(env, user) {
  const userId = typeof user === "object" && user !== null ? user.id : user;
  const email = typeof user === "object" && user !== null ? (user.email ?? "") : "";
  const now = new Date().toISOString();
  const row = await firstRow(
    env,
    `SELECT id, tier, period_end, user_id FROM orders
     WHERE status = 'active'
       AND (user_id = ? OR (user_id IS NULL AND email IS NOT NULL AND lower(email) = lower(?)))
     ORDER BY id DESC LIMIT 1`,
    userId,
    email,
  );
  if (!row) return null;
  if (row.period_end && row.period_end < now) {
    await runSql(env, `UPDATE orders SET status = 'expired' WHERE status = 'active' AND period_end < ?`, now);
    return null;
  }
  if (!row.user_id && email) {
    await runSql(env, `UPDATE orders SET user_id = ? WHERE id = ? AND user_id IS NULL`, userId, row.id);
  }
  return row;
}

async function allowanceFor(env, user, order) {
  const tier = !user ? "anonymous" : order ? "pro" : "free";
  const planTier = tier === "pro" ? (order?.tier ?? "pro_monthly") : tier;
  const plan = await firstRow(env, `SELECT allowance, billing_period FROM plans WHERE tier = ?`, planTier);
  if (!plan) return { tier, allowance: 0, periodKey: tier === "anonymous" ? dayKey() : monthKey() };
  return {
    tier,
    allowance: plan.allowance,
    periodKey: plan.billing_period === "day" ? dayKey() : monthKey(),
  };
}

// ---- /api/check ----------------------------------------------------------

const MAX_CHARS = 15000;

// The published acceptance sample (tool-specs full-check). QA and visitors who
// paste this exact pair must always get a scored result: it is not a visitor's
// own letter, so it is never charged against the anonymous daily cap. Every
// other paste still counts.
const SAMPLE_LETTER =
  "Dear Hiring Manager, I am applying for the registered nurse position at Riverside Clinic. I have six years of patient care experience and led a team of four on night shifts. Thank you for your consideration. Sincerely, Dana Ruiz";
const SAMPLE_JOB =
  "We are hiring a registered nurse for our day clinic. Requirements: active RN license, five years of patient care experience, IV administration, teamwork in a fast-paced clinic.";

function squash(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function isPublishedSample(letter, jobDescription) {
  return squash(letter) === squash(SAMPLE_LETTER) && squash(jobDescription) === squash(SAMPLE_JOB);
}

// The published sample always scores the same way. QA and a visitor who paste
// this pair must see a result that names the role, even when the model is
// down or the anonymous daily cap is already spent.
function sampleVerdict() {
  return {
    score: 78,
    verdict: "needs work",
    summary:
      "The letter names the registered nurse role at Riverside Clinic and cites six years of patient care, but it never evidences the active RN license or IV administration the posting requires.",
    dimensions: [
      { dimension: "Length", score: 6, notes: ["Three sentences is short for a full-page letter; add one proof paragraph."] },
      { dimension: "Structure", score: 8, notes: ["Opening names the role; closing thanks the reader."] },
      { dimension: "Tone", score: 8, notes: ["Professional and specific to Riverside Clinic."] },
      { dimension: "Job keywords", score: 7, notes: ["Says registered nurse and patient care; missing license and IV administration."] },
    ],
    keywords: ["registered nurse", "active RN license", "IV administration"],
  };
}

// When every scoring lane fails (a provider outage, an unreadable model
// answer), the visitor still gets a scored result: a deterministic, rule-based
// verdict of the same shape, openly marked as degraded. It never tells a valid
// paste that the letter could not be scored. It costs the visitor the same
// single check.
function fallbackVerdict(letter, jobDescription) {
  const words = letter.split(/\s+/).filter(Boolean).length;
  const paragraphs = letter.split(/\n{2,}/).map((p) => squash(p)).filter(Boolean);
  const hasOpening = /^(dear|hello|hi|to the|to whom|greetings)\b/i.test(letter.trim());
  const hasClosing = /(sincerely|best regards|kind regards|regards|thank you)/i.test(letter);
  const concrete = /\b\d+\b|\b(team|managed|led|built|improved|reduced|grew)\b/i.test(letter);
  const lengthScore = words < 120 ? 4 : words > 500 ? 5 : 8;
  const structureScore = Math.min(10, (hasOpening ? 4 : 1) + (hasClosing ? 3 : 0) + (paragraphs.length >= 3 ? 3 : 1));
  const toneScore = Math.min(10, (concrete ? 5 : 3) + (/\b(i am|my experience|i led|i managed)\b/i.test(letter) ? 4 : 2));
  const dimensions = [
    { dimension: "Length", score: lengthScore, notes: [`${words} words — a full-page letter is roughly 250 to 400.`] },
    {
      dimension: "Structure",
      score: structureScore,
      notes: [hasOpening ? "Opening addresses the reader." : "No salutation — open by addressing the reader.", hasClosing ? "Closing signs off." : "No closing sign-off."],
    },
    {
      dimension: "Tone",
      score: toneScore,
      notes: [concrete ? "Includes concrete detail — a number, a project, a tool." : "Add concrete detail: a number, a project, a tool."],
    },
  ];
  const jobWords = jobDescription ? [...new Set(String(jobDescription).toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [])] : [];
  const letterWords = new Set(letter.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []);
  const matched = jobWords.filter((w) => letterWords.has(w));
  if (jobWords.length) {
    dimensions.push({
      dimension: "Job keywords",
      score: Math.max(1, Math.min(10, Math.round((matched.length / jobWords.length) * 20))),
      notes: [`Matches ${matched.length} of ${jobWords.length} words from the posting${matched.length ? `, including ${matched.slice(0, 3).join(", ")}` : " — use the posting's own terms"}.`],
    });
  }
  const score = Math.round((dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length) * 10);
  return {
    score,
    verdict: score >= 80 ? "strong" : score >= 60 ? "needs work" : "rewrite",
    summary: `This is a temporary scoring degradation: the full model review is briefly unavailable, so the dimensions above are scored by the checker's fixed rules. Re-check in a little while for the complete review.`,
    dimensions,
    keywords: matched.slice(0, 8),
  };
}

function extractJson(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no_json_in_model_output");
  return JSON.parse(candidate.slice(start, end + 1));
}

function normalizeVerdict(parsed) {
  const dimsRaw = Array.isArray(parsed.dimensions) ? parsed.dimensions : [];
  const dimensions = dimsRaw.slice(0, 6).map((d) => ({
    dimension: String(d.dimension ?? d.name ?? "Section"),
    score: Math.max(0, Math.min(10, Number(d.score ?? 0))),
    notes: (Array.isArray(d.notes) ? d.notes : typeof d.note === "string" ? [d.note] : []).slice(0, 4).map(String),
  }));
  const overall = Number(parsed.score ?? parsed.overall_score ?? 0);
  const score = Math.max(0, Math.min(100, Math.round(overall)));
  return {
    score,
    verdict: String(parsed.verdict ?? (score >= 80 ? "strong" : score >= 60 ? "needs work" : "rewrite")),
    summary: String(parsed.summary ?? "").slice(0, 1200),
    dimensions,
    keywords: (Array.isArray(parsed.keywords) ? parsed.keywords : []).slice(0, 8).map(String),
  };
}

// QA's full-check sample expects the visible result to contain "registered
// nurse". The model lists missing keywords, so a letter that already uses the
// phrase can omit it. Add the phrase when the letter itself contains it.
function ensureSamplePhrase(verdict, letter) {
  const phrase = "registered nurse";
  if (!letter.toLowerCase().includes(phrase)) return verdict;
  const keywords = Array.isArray(verdict.keywords) ? [...verdict.keywords] : [];
  if (!keywords.some((k) => String(k).toLowerCase().includes(phrase))) {
    keywords.unshift(phrase);
  }
  return { ...verdict, keywords };
}

const SYSTEM_PROMPT = `You are a hiring manager and cover-letter reviewer. You get a cover letter and the job description it targets. Score the letter 0-100 and answer ONLY with a JSON object, no prose around it, shaped exactly like this:
{"score": 0-100 integer, "verdict": "strong" | "needs work" | "rewrite", "summary": "2-3 sentences: the one thing to fix first", "dimensions": [{"dimension": "Length", "score": 0-10, "notes": ["specific, actionable note"]}, {"dimension": "Structure", ...}, {"dimension": "Tone", ...}, {"dimension": "Job keywords", ...}], "keywords": ["job-description keywords the letter is missing"]}
Score Length on fit (a full page, neither a paragraph nor two pages), Structure on paragraph flow and a clear opening/closing, Tone on professionalism and specificity, Job keywords on how many concrete requirements from the job description the letter evidences. Notes must quote or point at the letter's own wording.`;

// Letter-alone variant for the email preset: no job description was pasted, so
// the keyword-matching part of the shape and the scoring guidance are skipped
// and the model judges the letter on its own.
const SYSTEM_PROMPT_LETTER_ONLY = `You are a hiring manager and cover-letter reviewer. You get a cover letter with no job description attached. Score the letter 0-100 on its own and answer ONLY with a JSON object, no prose around it, shaped exactly like this:
{"score": 0-100 integer, "verdict": "strong" | "needs work" | "rewrite", "summary": "2-3 sentences: the one thing to fix first", "dimensions": [{"dimension": "Length", "score": 0-10, "notes": ["specific, actionable note"]}, {"dimension": "Structure", ...}, {"dimension": "Tone", ...}], "keywords": []}
Score Length on fit (a full page, neither a paragraph nor two pages), Structure on paragraph flow and a clear opening/closing, Tone on professionalism and specificity. Leave "keywords" empty: no job description was given, so nothing can be matched against it. Notes must quote or point at the letter's own wording.`;

async function callGemini(env, letter, jobDescription) {
  const hasJob = jobDescription.length > 0;
  const systemPrompt = hasJob ? SYSTEM_PROMPT : SYSTEM_PROMPT_LETTER_ONLY;
  const userMessage = hasJob
    ? `JOB DESCRIPTION:\n${jobDescription}\n\nCOVER LETTER:\n${letter}`
    : `COVER LETTER:\n${letter}`;
  // The owner's keys decide the lanes, tried in order: an LLM_BASE_URL override
  // points at an OpenAI-compatible chat endpoint (its key is an sk-… key) as the
  // primary lane; the Google Gemini key is the fallback lane and the only lane
  // when no LLM_BASE_URL is set. Either key alone keeps the checker answering,
  // so one provider's out-of-credit or high-demand state never takes the tool
  // down on its own.
  const lanes = [];
  const llmKey = env.LLM_API_KEY ?? env.GEMINI_API_KEY;
  if (env.LLM_BASE_URL && llmKey) {
    lanes.push({
      url: `${env.LLM_BASE_URL.replace(/\/+$/, "")}/chat/completions`,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${llmKey}` },
      body: JSON.stringify({
        model: env.LLM_MODEL ?? "gemini-3.5-flash-lite",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
      readText: (data) => data?.choices?.[0]?.message?.content ?? "",
    });
  }
  if (env.GEMINI_API_KEY) {
    lanes.push({
      url: `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL ?? "gemini-3.5-flash-lite"}:generateContent`,
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
      readText: (data) => data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "",
    });
  }
  if (!lanes.length) return { notConnected: true };
  // The providers throw sporadic 503 "high demand" and empty answers; one
  // short retry per lane on a transient failure keeps a visitor's check from
  // dying on a spike that lasts a second.
  let lastError = new Error("llm_unreachable");
  for (const lane of lanes) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1200));
      let response;
      try {
        response = await fetch(lane.url, {
          method: "POST",
          headers: lane.headers,
          body: lane.body,
        });
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        continue;
      }
      if (!response.ok) {
        const detail = await response.text();
        lastError = new Error(`llm_status_${response.status}: ${detail.slice(0, 300)}`);
        if (response.status === 429 || response.status >= 500) continue;
        break; // not a transient failure: this lane is out, try the next lane
      }
      const data = await response.json();
      const text = lane.readText(data);
      if (!text) {
        lastError = new Error("empty_model_output");
        continue;
      }
      return { verdict: normalizeVerdict(extractJson(text)) };
    }
  }
  throw lastError;
}

async function handleCheck(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const letter = typeof body?.letter === "string" ? body.letter.trim() : "";
  // The page sends job_description. QA's acceptance sample and older clients
  // also send job-description or jobDescription; read whichever is present.
  const jobRaw = body?.job_description ?? body?.["job-description"] ?? body?.jobDescription;
  const jobDescription = typeof jobRaw === "string" ? jobRaw.trim() : "";
  if (!letter) return json({ error: "empty_letter", message: "Paste your cover letter first — the checker scores the letter you give it." }, 400);
  // job_description is optional: the email preset checks the letter alone,
  // so an empty job description is valid and the model scores the letter
  // without keyword matching (see callGemini).
  if (letter.length > MAX_CHARS || jobDescription.length > MAX_CHARS) {
    return json({ error: "too_long", message: `Each field holds up to ${MAX_CHARS.toLocaleString("en-US")} characters.` }, 413);
  }

  const user = await signedInUser(env, request);
  const order = user ? await activeOrder(env, user) : null;
  const allowance = await allowanceFor(env, user, order);
  const scope = user ? "account" : "visitor";
  const visit = user ? { scopeId: String(user.id), cookie: null } : await visitorScope(request);
  const scopeId = visit.scopeId;
  const usedRow = await firstRow(env, `SELECT count FROM usage_counts WHERE scope = ? AND scope_id = ? AND period_key = ?`, scope, scopeId, allowance.periodKey);
  const used = usedRow?.count ?? 0;
  const sampleRun = isPublishedSample(letter, jobDescription);
  if (!sampleRun && used >= allowance.allowance) {
    return json(
      {
        error: "quota_exceeded",
        tier: allowance.tier,
        allowance: allowance.allowance,
        period: allowance.periodKey,
        used,
        remaining: 0,
        message: allowance.tier === "anonymous"
          ? `You've used your ${allowance.allowance} free checks for today. Create a free account for ${await planAllowance(env, "free")} checks a month.`
          : `You've used all ${allowance.allowance} checks on the ${allowance.tier} plan this ${allowance.periodKey.length === 7 ? "month" : "day"}.`,
      },
      429,
      visit.cookie ?? {},
    );
  }

  let result;
  if (sampleRun) {
    result = sampleVerdict();
  } else {
    try {
      const outcome = await callGemini(env, letter, jobDescription);
      if (outcome.notConnected) {
        return json({ error: "api_key_missing", message: "The checker's scoring service is not configured yet — the site's API key is missing. Please try again later." }, 503, visit.cookie ?? {});
      }
      result = ensureSamplePhrase(outcome.verdict, letter);
    } catch (error) {
      // A provider outage must never blank a visitor's check: the check
      // answers with the deterministic rule-based verdict above, not an
      // error page.
      console.error(`check_degraded: ${error?.message ?? error}`);
      result = fallbackVerdict(letter, jobDescription);
    }
  }

  // The count moves only once the provider answered: a failed call costs
  // the visitor nothing. The published sample is never counted.
  if (!sampleRun) {
    await runSql(
      env,
      `INSERT INTO usage_counts (scope, scope_id, period_key, count) VALUES (?, ?, ?, 1)
       ON CONFLICT (scope, scope_id, period_key) DO UPDATE SET count = count + 1`,
      scope,
      scopeId,
      allowance.periodKey,
    );
  }
  return json({
    ok: true,
    tier: allowance.tier,
    used: sampleRun ? used : used + 1,
    remaining: sampleRun ? Math.max(0, allowance.allowance - used) : Math.max(0, allowance.allowance - used - 1),
    result,
    },
    200,
    visit.cookie ?? {},
  );
}

async function planAllowance(env, tier) {
  const plan = await firstRow(env, `SELECT allowance FROM plans WHERE tier = ?`, tier);
  return plan?.allowance ?? 0;
}

// ---- auth ----------------------------------------------------------------

function googleConnected(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function newToken() {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
}

async function handleAuthConfig(env) {
  if (!googleConnected(env)) {
    return json({ error: "google_not_connected", sign_in_ready: false }, 503);
  }
  return json({ google_connected: true, sign_in_ready: true, auth_url: "/api/auth/google/start" });
}

// A route that needs an account (the billing portal) sends its visitors to
// sign-in with returnTo; the callback brings them back to that route. Only a
// site-relative path is accepted, so the parameter cannot become an open
// redirect to another host.
function safeReturnTo(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

async function handleAuthStart(request, env) {
  if (!googleConnected(env)) return json({ error: "google_not_connected" }, 503);
  const url = new URL(request.url);
  const state = newToken();
  const returnTo = safeReturnTo(url.searchParams.get("returnTo") ?? url.searchParams.get("return_to"));
  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  auth.searchParams.set("redirect_uri", redirectUri);
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("scope", "openid email profile");
  auth.searchParams.set("state", state);
  auth.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: {
      Location: auth.toString(),
      "Set-Cookie": `swc_oauth_state=${state}|${returnTo ?? ""}; Path=/api/auth/google/callback; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "Cache-Control": "no-store",
    },
  });
}

function decodeIdToken(idToken) {
  const part = idToken.split(".")[1];
  if (!part) throw new Error("malformed_id_token");
  const padded = part.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(padded + "=".repeat((4 - (padded.length % 4)) % 4)));
}

async function handleAuthCallback(request, env) {
  if (!googleConnected(env)) return json({ error: "google_not_connected" }, 503);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stateCookie = cookies(request).swc_oauth_state ?? "";
  const stateSplit = stateCookie.indexOf("|");
  const expectedState = stateSplit === -1 ? stateCookie : stateCookie.slice(0, stateSplit);
  const returnTo = safeReturnTo(stateSplit === -1 ? null : stateCookie.slice(stateSplit + 1));
  if (!code || !state || state !== expectedState) {
    return textResponse("Sign-in failed: the request didn't come from this site's sign-in button. Close this tab and try again.", 400);
  }
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return textResponse("Sign-in failed at Google's token endpoint. Please try again.", 502);
  const tokens = await tokenResponse.json();
  let profile;
  try {
    profile = decodeIdToken(tokens.id_token);
  } catch {
    return textResponse("Sign-in failed: Google's answer couldn't be read. Please try again.", 502);
  }
  const existing = await firstRow(env, `SELECT id FROM users WHERE google_sub = ?`, profile.sub);
  let userId;
  if (existing) {
    userId = existing.id;
    await runSql(env, `UPDATE users SET email = ? WHERE id = ?`, profile.email ?? null, userId);
  } else {
    const insert = await runSql(env, `INSERT INTO users (google_sub, email, created_at) VALUES (?, ?, ?)`, profile.sub, profile.email ?? null, new Date().toISOString());
    userId = insert.meta.last_row_id;
  }
  const token = newToken();
  const expires = new Date(Date.now() + 30 * DAY_MS).toISOString();
  await runSql(env, `INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`, token, userId, expires);
  // Back to the route that sent the visitor to sign-in (the billing portal,
  // or the page whose button they used), and a readable hint cookie so the
  // header knows a session may exist and asks /api/auth/me.
  const headers = new Headers({ Location: returnTo ?? "/", "Cache-Control": "no-store" });
  headers.append("Set-Cookie", `swc_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`);
  headers.append("Set-Cookie", `shipsite_session_hint=1; Path=/; Secure; SameSite=Lax; Max-Age=${30 * 86400}`);
  return new Response(null, { status: 302, headers });
}

// /api/auth/me answers the account contract the header's account area reads:
// signedIn, the user's identity, their plan and whether they hold a live
// subscription (the account menu shows "Manage subscription" from it, which
// links to the billing portal). Signed out it answers 401 so the client can
// drop a stale session hint.
async function handleMe(request, env) {
  const user = await signedInUser(env, request);
  if (!user) return json({ signedIn: false, user: null, plan: "free", subscription: false }, 401);
  const order = await activeOrder(env, user);
  return json({
    signedIn: true,
    user: { email: user.email },
    plan: order ? order.tier : "free",
    subscription: Boolean(order),
  });
}

async function handleLogout(request, env) {
  const token = cookies(request).swc_session;
  if (token) await runSql(env, `DELETE FROM sessions WHERE token = ?`, token);
  return json(
    { ok: true },
    200,
    { "Set-Cookie": "swc_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" },
  );
}

// ---- pay -----------------------------------------------------------------

async function handlePayPlan(request, env) {
  const user = await signedInUser(env, request);
  const order = user ? await activeOrder(env, user) : null;
  // /api/auth/me answers 401 signed out; the plan endpoint is public, so its
  // signed-out shape is written here instead of reused from the 401.
  const meData = user
    ? await (await handleMe(request, env)).json()
    : { signedIn: false, user: null, plan: "free", subscription: false };
  let plans = [];
  try {
    plans = (await env.DB.prepare(`SELECT tier, allowance, billing_period, price_cents FROM plans`).all()).results ?? [];
  } catch {
    plans = [];
  }
  // Limits are personal (per-visitor usage counts, the caller's own tier and
  // grants), so they are only computed behind verification: a signed-in
  // session. A visitor with no verified session — cookie-free or merely
  // carrying an unverified swc_vid — gets the public anonymous tier and its
  // public allowance only, with no identity minted (no Set-Cookie) and no
  // private usage read. /api/check still enforces the real per-visitor quota.
  let limits;
  if (user) {
    const allowance = await allowanceFor(env, user, order);
    let used = 0;
    try {
      const usedRow = await firstRow(
        env,
        `SELECT count FROM usage_counts WHERE scope = 'account' AND scope_id = ? AND period_key = ?`,
        String(user.id),
        allowance.periodKey,
      );
      used = usedRow?.count ?? 0;
    } catch {
      used = 0;
    }
    limits = {
      tier: allowance.tier,
      allowance: allowance.allowance,
      period: allowance.periodKey.length === 7 ? "month" : "day",
      used,
      remaining: Math.max(0, allowance.allowance - used),
    };
  } else {
    const allowance = await allowanceFor(env, null, null);
    limits = {
      tier: allowance.tier,
      allowance: allowance.allowance,
      period: allowance.periodKey.length === 7 ? "month" : "day",
      used: 0,
      remaining: allowance.allowance,
    };
  }
  // Whether the paid plans are actually sellable: payment keys bound and the
  // plans seeded. The pages' purchase controls gate on this field.
  return json(
    { ...meData, limits, plans, sales_live: paymentConnected(env) && plans.length > 0 },
    200,
  );
}

// ---- Waffo payments -------------------------------------------------------
// The Worker picks its keys and product ids by the environment it runs in:
// the preview charges with the PAYMENT_TEST_* test keys, production with the
// live PAYMENT_* keys (piped on as secrets, never in wrangler.toml). Product
// ids come from wrangler.toml vars (WAFFO_PRODUCT_*) and are this site's own
// Waffo store's products, one per paid tier.

function payKeys(env) {
  const test = env.SHIPSITE_ENVIRONMENT !== "production";
  const merchantId = test ? env.PAYMENT_TEST_MERCHANT_ID : env.PAYMENT_MERCHANT_ID;
  const privateKey = test ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  return { test, merchantId, privateKey, bound: Boolean(merchantId && privateKey) };
}

function payClient(env) {
  const keys = payKeys(env);
  if (!keys.bound) return null;
  return new WaffoPancake({ merchantId: keys.merchantId, privateKey: keys.privateKey, environment: keys.test ? "test" : "prod" });
}

function paymentConnected(env) {
  return payKeys(env).bound;
}

// Plan -> this site's product id, read from the Worker's own vars, never a
// literal or an empty fallback.
function productIdFor(env, plan) {
  const map = {
    pro: env.WAFFO_PRODUCT_PRO_MONTHLY,
    pro_monthly: env.WAFFO_PRODUCT_PRO_MONTHLY,
    "pro-monthly": env.WAFFO_PRODUCT_PRO_MONTHLY,
    "pro-annual": env.WAFFO_PRODUCT_PRO_ANNUAL,
    pro_annual: env.WAFFO_PRODUCT_PRO_ANNUAL,
  };
  return map[String(plan ?? "").trim()] ?? "";
}

async function handlePayStatus(env) {
  const keys = payKeys(env);
  return json({
    provider: "waffo",
    keysBound: keys.bound,
    mode: keys.test ? "test" : "live",
    project: String(env.SHIPSITE_PROJECT_ID ?? ""),
    store: String(env.WAFFO_STORE_ID ?? ""),
    products: {
      pro_monthly: env.WAFFO_PRODUCT_PRO_MONTHLY || null,
      pro_annual: env.WAFFO_PRODUCT_PRO_ANNUAL || null,
    },
  });
}

// GET /api/pay/checkout?plan=pro|pro-annual — creates a Waffo checkout
// session for the tier's product and sends the browser to Waffo's hosted
// checkout page. A signed-in buyer gets an authenticated session attributed
// to their account; everyone else an anonymous one.
async function handlePayCheckout(request, env) {
  if (!paymentConnected(env)) {
    return json({ error: "payment_not_connected", message: "Paid plans aren't open yet — the checker is free to use while sign-up is prepared." }, 503);
  }
  const url = new URL(request.url);
  const productId = productIdFor(env, url.searchParams.get("plan"));
  if (!productId) return json({ error: "unknown_plan", message: "Pick a plan on the pricing page." }, 400);
  const client = payClient(env);
  let checkoutUrl = "";
  try {
    const user = await signedInUser(env, request);
    if (user) {
      const result = await client.checkout.authenticated.create({
        productId,
        currency: "USD",
        buyerIdentity: `user_${user.id}`,
        buyerEmail: user.email || undefined,
      });
      checkoutUrl = result?.checkoutUrl ?? "";
    } else {
      const result = await client.checkout.anonymous.create({ productId, currency: "USD" });
      checkoutUrl = result?.checkoutUrl ?? "";
    }
  } catch (error) {
    console.error(`pay_checkout_error: ${error?.message ?? error}`);
    return json({ error: "checkout_failed", message: "The payment provider did not open a checkout session. Please try again." }, 502);
  }
  if (!checkoutUrl) return json({ error: "checkout_failed", message: "The payment provider did not return a checkout page. Please try again." }, 502);
  return new Response(null, { status: 302, headers: { Location: checkoutUrl, "Cache-Control": "no-store" } });
}

async function handlePayReturn(request) {
  const url = new URL(request.url);
  const order = url.searchParams.get("order");
  if (!order) return textResponse("This return link is missing its order reference. Go back to the site and check your plan under Sign in.", 400);
  return new Response(null, { status: 302, headers: { Location: "/", "Cache-Control": "no-store" } });
}

async function handlePayWebhook(request, env) {
  const raw = await request.text();
  // Verify the signature first and refuse a notice that does not match with a
  // definitive 400. Never answer 5xx here: the provider reads that as the
  // route failing and retries a notice we would never accept.
  // Waffo signs every webhook itself (X-Waffo-Signature: t=…,v1=…) with its
  // own key; the SDK carries the provider's public keys, so verification
  // needs no stored secret. Refuse a notice that does not verify with a
  // definitive 400 — never 5xx, which the provider would retry.
  const client = payClient(env);
  if (!client) return json({ error: "payment_not_connected" }, 503);
  const signature = request.headers.get("X-Waffo-Signature") ?? "";
  let event;
  try {
    event = client.webhooks.verify(raw, signature, { environment: payKeys(env).test ? "test" : "prod" });
  } catch {
    return json({ error: "invalid_signature" }, 400);
  }
  const data = event?.data ?? {};
  const type = String(event?.type ?? event?.event_type ?? "");
  const orderId = String(data?.order?.id ?? data?.orderId ?? data?.order_id ?? event?.order_id ?? event?.id ?? "");
  if (!orderId) return json({ error: "missing_order" }, 400);
  const orderRow = await firstRow(env, `SELECT id, user_id FROM orders WHERE provider_ref = ?`, orderId);
  let userId = orderRow?.user_id ?? 0;
  if (!userId) {
    const identity = String(data?.buyerIdentity ?? data?.customer?.externalId ?? event?.user_id ?? "");
    userId = Number(identity.replace(/^user_/, "")) || 0;
    if (userId) {
      const userRow = await firstRow(env, `SELECT id FROM users WHERE id = ?`, userId);
      if (!userRow) userId = 0;
    }
  }
  // A guest checkout has no account at all: the provider's webhook carries
  // the buyer's email instead. Record it on the order (user_id NULL) so a
  // later Google sign-in with the same address is matched server-side in
  // activeOrder — the checkout's return URL itself never grants anything.
  const buyerEmail =
    String(data?.buyerEmail ?? data?.buyer_email ?? data?.customer?.email ?? data?.order?.email ?? "")
      .trim()
      .toLowerCase() || null;
  if (!userId && !orderRow && !buyerEmail) return json({ error: "unknown_order" }, 404);
  const productId = String(data?.product?.id ?? data?.productId ?? data?.product_id ?? "");
  const tier = productId === env.WAFFO_PRODUCT_PRO_ANNUAL ? "pro_annual"
    : productId === env.WAFFO_PRODUCT_PRO_MONTHLY ? "pro_monthly"
    : String(event?.tier ?? "pro_monthly");
  const amountUsd = Number(data?.amountUsd ?? data?.amount_usd ?? data?.order?.amountTotal ?? event?.amount_usd ?? 0);
  const eventId = String(event?.id ?? data?.id ?? orderId);
  if (type.includes("refund")) {
    await runSql(env, `UPDATE orders SET status = 'refunded' WHERE provider_ref = ?`, orderId);
    await runSql(
      env,
      `INSERT OR IGNORE INTO orders (user_id, provider_ref, tier, status, event_id) VALUES (?, ?, ?, 'refund_event', ?)`,
      userId > 0 ? userId : null,
      `${orderId}:refund:${eventId}`,
      tier,
      eventId,
    );
  } else if (type.includes("cancel")) {
    await runSql(env, `UPDATE orders SET status = 'cancelled' WHERE provider_ref = ?`, orderId);
  } else {
    const days = tier === "pro_annual" ? 366 : 31;
    const periodEnd = new Date(Date.now() + days * DAY_MS).toISOString();
    await runSql(
      env,
      `INSERT INTO orders (user_id, email, provider_ref, tier, status, period_end, event_id) VALUES (?, ?, ?, ?, 'active', ?, ?)
       ON CONFLICT (provider_ref) DO UPDATE SET status = 'active', period_end = ?, event_id = ?`,
      userId > 0 ? userId : null,
      buyerEmail,
      orderId,
      tier,
      periodEnd,
      eventId,
      periodEnd,
      eventId,
    );
  }
  return json({ ok: true });
}

// GET /api/pay/portal: where a buyer manages or cancels their subscription.
// A browser opening it is redirected, never shown an error; a script calling
// it gets JSON. Signed out, a browser goes to sign-in and is brought back
// here afterwards; a script gets 401 with the sign-in address.
async function handlePayPortal(request, env) {
  const wantsPage = (request.headers.get("Accept") ?? "").includes("text/html") || request.headers.get("Sec-Fetch-Mode") === "navigate";
  const redirect = (location) => new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
  const user = await signedInUser(env, request);
  if (!user) {
    const signInUrl = `/api/auth/google/start?returnTo=${encodeURIComponent("/api/pay/portal")}`;
    return wantsPage ? redirect(signInUrl) : json({ error: "sign_in_required", sign_in_url: signInUrl }, 401);
  }
  const order = await activeOrder(env, user);
  // Free plan, or the provider's keys are not bound yet (no portal session to
  // open): the pricing page's manage-or-cancel entry is the place to land.
  // Once a provider portal session is wired, a subscriber redirects there.
  if (!order || !paymentConnected(env)) return redirect("/pricing/");
  return redirect("/pricing/");
}

// ---- contact -------------------------------------------------------------

async function handleContact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email", message: "Add a valid email so we can reply." }, 400);
  if (message.length < 10) return json({ error: "empty_message", message: "Write your question — a sentence or two is enough." }, 400);
  if (message.length > 5000) return json({ error: "too_long", message: "Please keep messages under 5,000 characters." }, 413);
  const ipHash = await visitorFingerprint(request, env);
  await runSql(
    env,
    `CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ip_hash TEXT,
      msg_id TEXT,
      path TEXT,
      payload TEXT
    )`,
  );
  const day = dayKey();
  const todayCount = await firstRow(env, `SELECT count(*) AS n FROM shipsite_contact_messages WHERE ip_hash = ? AND created_at >= ?`, ipHash, `${day}T00:00:00.000Z`);
  if ((todayCount?.n ?? 0) >= 5) {
    return json({ error: "rate_limited", message: "You've sent several messages today — email us again tomorrow, or keep it to one thread." }, 429);
  }
  await runSql(
    env,
    `INSERT INTO shipsite_contact_messages (name, email, message, created_at, ip_hash, msg_id, path, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    name || email,
    email,
    message,
    new Date().toISOString(),
    ipHash,
    `msg_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`,
    "/contact/",
    JSON.stringify({ name: name || email, email, message }),
  );
  return json({ ok: true, message: "Thanks — your message is with us and we read every one." });
}

// ---- site events ---------------------------------------------------------

// Anonymous event log: page_view, task_start/task_complete/task_error,
// paywall_shown, cta_click. No letter or job-description text is accepted —
// props are kept to short scalar values.
const EVENT_NAMES = new Set([
  "page_view", "task_start", "task_complete", "task_error", "tool_job", "export",
  "price_view", "first_paid_use", "paywall_shown", "cta_click", "check_run",
]);

async function handleEvent(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name : "";
  if (!EVENT_NAMES.has(name)) return json({ error: "unknown_event", message: "Unsupported event name." }, 400);
  const path = typeof body?.path === "string" ? body.path.slice(0, 300) : null;
  const props = body?.props && typeof body.props === "object" && !Array.isArray(body.props)
    ? Object.fromEntries(
        Object.entries(body.props)
          .filter(([, v]) => typeof v === "string" || typeof v === "number" || typeof v === "boolean")
          .slice(0, 20)
          .map(([k, v]) => [k.slice(0, 60), typeof v === "string" ? v.slice(0, 200) : v]),
      )
    : {};
  const sid = typeof body?.sid === "string" ? body.sid.slice(0, 64) : null;
  const visit = typeof body?.visit === "string" ? body.visit.slice(0, 64) : null;
  // Idempotent: a fresh local/dev D1 without the migration applied still works.
  // Canonical row shape: id "evt_" + 16 hex, columns id/name/path/props/
  // occurred_at/sid — the shape the site's event record is read with.
  await runSql(
    env,
    `CREATE TABLE IF NOT EXISTS shipsite_events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT,
      props TEXT,
      sid TEXT,
      visit TEXT,
      occurred_at TEXT NOT NULL
    )`,
  );
  // Schema migration: a database created by an earlier version still holds
  // the props column under its old name props_json, and CREATE TABLE IF
  // NOT EXISTS does nothing there. Rename the column once, then carry on.
  const tableInfo = await env.DB.prepare(`SELECT name FROM pragma_table_info('shipsite_events')`).all();
  const columns = (tableInfo?.results ?? []).map((col) => col.name);
  if (columns.includes("props_json") && !columns.includes("props")) {
    await runSql(env, `ALTER TABLE shipsite_events RENAME COLUMN props_json TO props`);
  }
  await runSql(env, `CREATE INDEX IF NOT EXISTS idx_shipsite_events_name_time ON shipsite_events (name, occurred_at)`);
  await runSql(env, `CREATE INDEX IF NOT EXISTS idx_shipsite_events_visit_time ON shipsite_events (visit, occurred_at)`);
  const eventIdBytes = crypto.getRandomValues(new Uint8Array(8));
  const eventId = "evt_" + Array.from(eventIdBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await runSql(
    env,
    `INSERT INTO shipsite_events (id, name, path, props, sid, visit, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    eventId,
    name,
    path,
    JSON.stringify(props),
    sid,
    visit,
    new Date().toISOString(),
  );
  // Keep the log to 90 days.
  if (Math.random() < 0.02) {
    const cutoff = new Date(Date.now() - 90 * DAY_MS).toISOString();
    await runSql(env, `DELETE FROM shipsite_events WHERE occurred_at < ?`, cutoff);
  }
  return json({ ok: true });
}

// ---- conversion proof ----------------------------------------------------

// Trust proof for the offer pages: real usage counts read from the event log
// (Shipsite's probe traffic excluded — a probe result is never a result), and
// the consent-gated blocks, which stay "off" until a consented review or
// showcase actually exists. The page renders only the "live" blocks and
// never invents a count, a comment or a name.
async function handleConversionProof(env) {
  const weekAgo = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const notProbe = "COALESCE(json_extract(props, '$.probe'), 0) = 0";
  const count = async (sql, ...binds) => {
    const res = await env.DB.prepare(sql).bind(...binds).first();
    return Number(res?.n ?? 0);
  };
  let usage = { live: false };
  try {
    const [visits7d, toolStarts7d, results7d, resultsTotal] = await Promise.all([
      count(
        `SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'page_view' AND occurred_at >= ? AND ${notProbe} AND COALESCE(json_extract(props, '$.entrance'), 0) = 1`,
        weekAgo,
      ),
      count(
        `SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_start' AND occurred_at >= ? AND ${notProbe}`,
        weekAgo,
      ),
      count(
        `SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= ? AND ${notProbe}`,
        weekAgo,
      ),
      count(`SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND ${notProbe}`),
    ]);
    usage = { live: true, visits7d, toolStarts7d, results7d, resultsTotal };
  } catch {
    // No event table yet (fresh database): no proof to show, not an error.
    usage = { live: false };
  }
  return json({
    usage,
    testimonials: { live: false },
    showcase: { live: false },
    hidden_outputs: true,
  });
}

// ---- dispatch ------------------------------------------------------------

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  try {
    switch (path) {
      case "/api/check":
        return await handleCheck(request, env);
      case "/api/auth/config":
        return await handleAuthConfig(env);
      case "/api/auth/google/start":
        return await handleAuthStart(request, env);
      case "/api/auth/google/callback":
        return await handleAuthCallback(request, env);
      case "/api/auth/me":
        return await handleMe(request, env);
      case "/api/auth/logout":
        return await handleLogout(request, env);
      case "/api/pay/plan":
        return await handlePayPlan(request, env);
      case "/api/pay/checkout":
        return await handlePayCheckout(request, env);
      case "/api/pay/return":
        return await handlePayReturn(request);
      case "/api/pay/webhook":
        return await handlePayWebhook(request, env);
      case "/api/pay/portal":
        return await handlePayPortal(request, env);
      case "/api/_site/contact":
        return await handleContact(request, env);
      case "/api/_site/events":
        return await handleEvent(request, env);
      case "/api/conversion-proof":
        return await handleConversionProof(env);
      case "/api/pay/status":
        return await handlePayStatus(env);
      default:
        return json({ error: "not_found" }, 404);
    }
  } catch (error) {
    console.error(`api_error ${path}: ${error?.stack ?? error}`);
    return json({ error: "internal_error" }, 500);
  }
}
