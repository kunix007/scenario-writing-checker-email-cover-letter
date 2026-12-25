// The site's /api routes (backend-contract.md). worker.mjs dispatches
// /api/* here before it serves the built pages.
//
// Letters and job descriptions are processed in the cloud for that one job
// only: nothing a visitor pastes is ever written to D1, a log or a secret.

import { WaffoPancake } from "@waffo/pancake-ts";
import { recordTrialTask } from "./trial-task.mjs";
import siteConfig from "../lib/site-config.json";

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

// The rewrite meter reads one row per account per calendar month from
// rewrite_usage (migration 0006): how many line rewrites the plan allows and
// how many the account has used. The letter and job text are never stored —
// only the count. Free accounts have no rewrites; the paid tiers meter
// monthly (a yearly plan still resets its 150/600 window every month).
async function rewriteReadout(env, user, order) {
  const tier = order?.tier ?? "free";
  const plan = await firstRow(env, `SELECT allowance FROM plans WHERE tier = ?`, tier);
  const limit = plan?.allowance ?? 0;
  const periodKey = monthKey();
  const email = (user?.email ?? "").trim().toLowerCase();
  const usedRow = email
    ? await firstRow(env, `SELECT used FROM rewrite_usage WHERE email = ? AND period_start = ?`, email, periodKey)
    : null;
  const used = usedRow?.used ?? 0;
  const reset = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
  return { tier, limit, used, reset, periodKey };
}

// ---- /api/rewrite ----------------------------------------------------------

function extractJson(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no_json_in_model_output");
  return JSON.parse(candidate.slice(start, end + 1));
}

// The rewrite prompt: the model rewrites the lines the visitor picked so
// they evidence the job description's requirements, and answers only with
// JSON shaped exactly like the parser below expects.
const REWRITE_SYSTEM_PROMPT = `You are an expert cover-letter editor. You get a cover letter (its lines numbered), the job description it targets, and the line numbers to rewrite. Rewrite ONLY those lines so each one evidences a concrete requirement from the job description with specific, honest detail drawn from the letter itself — never invent employers, numbers or credentials that are not in the letter. Keep each line's role in the letter (an opening stays an opening; a closing stays a closing) and a professional, human tone. Answer ONLY with a JSON object, no prose around it, shaped exactly like this:
{"rewrites": [{"line": 2, "before": "the original line text", "after": "the rewritten line text"}]}
"before" must copy the original line exactly as it was given; "after" is the improved line, similar in length, ready to paste back over it. Include exactly one entry per requested line, in the order the lines were requested.`;

async function callRewriteModel(env, draft, job, lines) {
  const numbered = draft.split("\n").map((text, i) => `${i + 1}. ${text}`).join("\n");
  const userMessage = [
    job ? `JOB DESCRIPTION:\n${job}` : "JOB DESCRIPTION: (none given — rewrite for professional strength)",
    `COVER LETTER (numbered lines):\n${numbered}`,
    `LINES TO REWRITE: ${lines.join(", ")}`,
  ].join("\n\n");
  // The owner's key decides the lane: an LLM_BASE_URL points at an
  // OpenAI-compatible chat endpoint; with no base URL the same key is a
  // Google Gemini key and the Gemini endpoint is used directly.
  const apiKey = env.LLM_API_KEY;
  if (!apiKey) return { notConnected: true };
  const baseUrl = (env.LLM_BASE_URL ?? "").replace(/\/+$/, "");
  const lane = baseUrl
    ? {
        url: `${baseUrl}/chat/completions`,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: env.LLM_MODEL ?? "gemini-3.5-flash-lite",
          messages: [
            { role: "system", content: REWRITE_SYSTEM_PROMPT },
            { role: "user", content: userMessage },
          ],
          temperature: 0.4,
          response_format: { type: "json_object" },
        }),
        readText: (data) => data?.choices?.[0]?.message?.content ?? "",
      }
    : {
        url: `https://generativelanguage.googleapis.com/v1beta/models/${env.LLM_MODEL ?? "gemini-3.5-flash-lite"}:generateContent`,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: REWRITE_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        }),
        readText: (data) => data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "",
      };
  // The providers throw sporadic 429/5xx and empty answers; one short retry
  // keeps a paid rewrite from dying on a one-second spike.
  let lastError = new Error("llm_unreachable");
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1200));
    let response;
    try {
      response = await fetch(lane.url, { method: "POST", headers: lane.headers, body: lane.body });
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      continue;
    }
    if (!response.ok) {
      const detail = await response.text();
      lastError = new Error(`llm_status_${response.status}: ${detail.slice(0, 300)}`);
      if (response.status === 429 || response.status >= 500) continue;
      break; // not a transient failure: this lane is out
    }
    const data = await response.json();
    const text = lane.readText(data);
    if (!text) {
      lastError = new Error("empty_model_output");
      continue;
    }
    return { parsed: extractJson(text) };
  }
  throw lastError;
}

// The model's answer is normalized against the request: only requested lines
// come back, each carrying the exact original text from the draft, bounded.
function normalizeRewrites(parsed, draftLines, requested) {
  const raw = Array.isArray(parsed?.rewrites) ? parsed.rewrites : [];
  const out = [];
  for (const line of requested) {
    const match = raw.find((entry) => Number(entry?.line) === line);
    const before = draftLines[line - 1] ?? "";
    const after = String(match?.after ?? "").trim();
    if (!before.trim() || !after) continue;
    out.push({ line, before, after: after.slice(0, 1200) });
  }
  return out;
}
// ---- trial_task settlement ------------------------------------------------
// One server-only measurement row per logical rewrite job, written by
// backend/trial-task.mjs into shipsite_events. It is reachable only from the
// settlement call sites inside handleRewrite below — no /api route exposes it,
// so a browser can never create a trial_task row. Every field comes from
// server facts (the verified session, the active paid order, the D1 counter),
// never from the request payload, the page's claims, the price or the plan
// name. Own use, probes and tests stay out: the production gate plus the
// real Google session + active paid order required here exclude everything a
// probe or a preview check could produce.
const TRIAL_TASK_COVERED_FROM = "2026-12-25"; // first build carrying continuous, complete measurement under this policy

// Mirror lib/shipsite-measure-mode.js on the server: only the aggregate mode
// measures, and a browser opt-out signal (DNT / Sec-GPC) keeps the row out.
function analyticsAllowed(request) {
  const policy = siteConfig?.runtimePrivacy;
  const mode = policy?.analytics === "none" ? "none"
    : policy?.analytics === "session" && policy.requiresConsent === true ? "session" : "aggregate";
  if (mode !== "aggregate") return false;
  return request.headers.get("DNT") !== "1" && request.headers.get("Sec-GPC") !== "1";
}

async function settleTrialTask(env, request, task) {
  try {
    await recordTrialTask(env.DB, {
      projectId: env.SHIPSITE_PROJECT_ID,
      jobId: task.jobId,
      outcome: task.outcome,
      completedAt: new Date().toISOString(),
      production: env.SHIPSITE_ENVIRONMENT === "production",
      realVisitor: task.realVisitor === true,
      analyticsAllowed: analyticsAllowed(request),
      // The entitlement actually reserved by the gates above: an active paid
      // order. This site sells no packs, so no pack can change that.
      access: "paid",
      // No free limit exists for this job — free checking is unmetered
      // on-device and the metered rewrite is a paid calendar-month allowance,
      // not a free 30-day limit — so the contract's "null for incompatible
      // policies" applies. Unknown cost stays null too: the model does not
      // report an actual USD price and a per-token estimate is never
      // substituted.
      allowance: null,
      costMicros: null,
      // 1 once per account reaching its plan's rewrite allowance (the job that
      // spends the last unit — the jobId embeds the count, so exactly one job
      // per period carries it), else 0.
      hit: task.hit === true,
      coveredFrom: TRIAL_TASK_COVERED_FROM,
    });
  } catch (error) {
    // Measurement never breaks the visitor's rewrite answer.
    console.error(`trial_task_settlement_failed: ${error?.message ?? error}`);
  }
}

// POST /api/rewrite — the paid cloud line rewrite. Signed-in buyers on the
// Rewrite or Pro tiers only: anonymous and free accounts get 402
// upgrade_required, a spent month gets 429, a missing owner key 503. The
// letter and job text are forwarded to the model and never stored; only the
// per-account monthly count is written to rewrite_usage.
async function handleRewrite(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body = {};
  try {
    body = await readJson(request);
  } catch {
    body = {};
  }
  const draft = typeof body?.draft === "string" ? body.draft.replace(/\r\n/g, "\n") : "";
  const job = typeof body?.job === "string" ? body.job.trim() : "";
  const lines = Array.isArray(body?.lines)
    ? [...new Set(body.lines.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1))]
    : [];
  if (!draft.trim()) {
    return json({ error: "bad_request", message: "Paste your cover letter first — the rewrite improves the lines you pick from it." }, 400);
  }
  if (draft.length > 20000 || job.length > 20000) {
    return json({ error: "bad_request", message: "The letter or job text is too long for one rewrite pass (20,000 characters each)." }, 400);
  }
  const draftLines = draft.split("\n");
  if (!lines.length || lines.some((n) => n > draftLines.length)) {
    return json({ error: "bad_request", message: "Pick at least one line of the letter to rewrite." }, 400);
  }
  if (lines.length > 20) {
    return json({ error: "bad_request", message: "Rewrite up to 20 lines in one pass — split longer letters." }, 400);
  }

  const user = await signedInUser(env, request);
  const order = user ? await activeOrder(env, user) : null;
  const readout = await rewriteReadout(env, user, order);
  // Anonymous and free visitors get the upgrade answer (backend-contract):
  // sign in with Google and start Rewrite or Pro to use the cloud rewrites.
  if (!user || !order) {
    return json(
      {
        error: "upgrade_required",
        tier: readout.tier,
        rewrite_used: readout.used,
        rewrite_limit: readout.limit,
        message: "Cloud line rewrites are part of the paid plans. Sign in and start Rewrite — $4 for your first month, then $12 a month for 150 rewrites.",
      },
      402,
    );
  }
  // The owner's model key decides whether the rewrite can run at all: a
  // missing key is a 503 before anything is metered.
  if (!env.LLM_API_KEY) {
    return json(
      { error: "LLM_API_KEY_not_connected", message: "The rewrite service isn't connected yet — the site's model key is missing. Nothing was counted." },
      503,
    );
  }
  if (readout.used >= readout.limit) {
    return json(
      {
        error: "allowance_exceeded",
        tier: readout.tier,
        rewrite_used: readout.used,
        rewrite_limit: readout.limit,
        reset: readout.reset,
        message: `You've used all ${readout.limit} rewrites on the ${readout.tier.replace(/_/g, " ")} plan this month. They reset on ${readout.reset}.`,
      },
      429,
    );
  }

  // The logical job id, from server facts only. Stable across client retries
  // of a failed call (the counter moves only on success), so a retry settles
  // into the same trial_task row via INSERT OR IGNORE instead of a second one.
  const trialJobId = `rewrite:${(user.email ?? "").trim().toLowerCase()}:${readout.periodKey}:${readout.used + 1}`;
  const settleTrial = (outcome) =>
    settleTrialTask(env, request, {
      jobId: trialJobId,
      outcome,
      realVisitor: Boolean(user && order),
      hit: readout.used + 1 >= readout.limit,
    });

  let parsed;
  try {
    const outcome = await callRewriteModel(env, draft, job, lines);
    if (outcome.notConnected) {
      return json(
        { error: "LLM_API_KEY_not_connected", message: "The rewrite service isn't connected yet — the site's model key is missing. Nothing was counted." },
        503,
      );
    }
    parsed = outcome.parsed;
  } catch (error) {
    console.error(`rewrite_failed: ${error?.message ?? error}`);
    // The model was attempted (retries included) and delivered nothing usable:
    // an error settlement for this logical job.
    await settleTrial("error");
    return json(
      { error: "rewrite_failed", message: "The rewrite service didn't answer just now. Nothing was counted — try again in a moment." },
      502,
    );
  }
  const rewrites = normalizeRewrites(parsed, draftLines, lines);
  if (!rewrites.length) {
    await settleTrial("error");
    return json(
      { error: "rewrite_failed", message: "The rewrite came back empty for the lines you picked. Nothing was counted — try again." },
      502,
    );
  }

  // The count moves only once the model answered: a failed call costs the
  // account nothing. One call is one rewrite, however many lines it touched.
  const now = new Date().toISOString();
  await runSql(
    env,
    `INSERT INTO rewrite_usage (email, period_start, used, updated_at) VALUES (?, ?, 1, ?)
     ON CONFLICT (email, period_start) DO UPDATE SET used = used + 1, updated_at = ?`,
    (user.email ?? "").trim().toLowerCase(),
    readout.periodKey,
    now,
    now,
  );
  await settleTrial("ok");
  return json({ rewrites, rewrite_used: readout.used + 1, rewrite_limit: readout.limit });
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
// /api/auth/me answers the account contract the header's account area reads:
// signed_in, the account's email, and its tier (the paid plan or free).
// Signed out it answers 200 with the free tier — the probe-safe public shape.
async function handleMe(request, env) {
  const user = await signedInUser(env, request);
  if (!user) {
    return json({
      signed_in: false,
      email: null,
      tier: "free",
      signedIn: false,
      user: null,
      plan: "free",
      subscription: false,
    });
  }
  const order = await activeOrder(env, user);
  const tier = order ? order.tier : "free";
  return json({
    signed_in: true,
    email: user.email ?? null,
    tier,
    signedIn: true,
    user: { email: user.email ?? null },
    plan: tier,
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
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405);
  const user = await signedInUser(env, request);
  const order = user ? await activeOrder(env, user) : null;
  // The visitor's own tier and rewrite meter when signed in; the free tier's
  // zeros when not (the contract's anonymous sample: reset "n/a").
  const readout = await rewriteReadout(env, user, order);
  let plans = [];
  try {
    plans = (await env.DB.prepare(`SELECT tier, allowance, billing_period, price_cents FROM plans`).all()).results ?? [];
  } catch {
    plans = [];
  }
  // Whether the paid plans are actually sellable: payment keys bound and the
  // plans seeded. The pages' purchase controls gate on this field.
  return json(
    {
      tier: readout.tier,
      rewrite_used: readout.used,
      rewrite_limit: readout.limit,
      reset: user ? readout.reset : "n/a",
      plans,
      sales_live: paymentConnected(env) && plans.length > 0,
    },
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
// Plan -> this site's product id, read from the Worker's own vars, never a
// literal or an empty fallback. `rewrite` is the entry offer's alias for the
// monthly Rewrite tier; the old pro-annual spellings stay aliases for
// pro-yearly so an old bookmarked link still buys the yearly Pro tier.
function productIdFor(env, plan) {
  const key = String(plan ?? "").trim().toLowerCase().replace(/_/g, "-");
  const monthly = env.WAFFO_PRODUCT_REWRITE_MONTHLY ?? "";
  const yearly = env.WAFFO_PRODUCT_REWRITE_YEARLY ?? "";
  const proMonthly = env.WAFFO_PRODUCT_PRO_MONTHLY ?? "";
  const proYearly = env.WAFFO_PRODUCT_PRO_YEARLY ?? "";
  const map = {
    rewrite: monthly,
    "rewrite-monthly": monthly,
    "rewrite-yearly": yearly,
    "rewrite-annual": yearly,
    pro: proMonthly,
    "pro-monthly": proMonthly,
    "pro-yearly": proYearly,
    "pro-annual": proYearly,
  };
  return map[key] ?? "";
}

// Product id -> the tier the plans table meters it with.
function tierForProduct(env, productId) {
  const pairs = [
    [env.WAFFO_PRODUCT_REWRITE_MONTHLY, "rewrite_monthly"],
    [env.WAFFO_PRODUCT_REWRITE_YEARLY, "rewrite_yearly"],
    [env.WAFFO_PRODUCT_PRO_MONTHLY, "pro_monthly"],
    [env.WAFFO_PRODUCT_PRO_YEARLY, "pro_yearly"],
  ];
  const hit = pairs.find(([id]) => id && id === productId);
  return hit ? hit[1] : "";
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
      rewrite_monthly: env.WAFFO_PRODUCT_REWRITE_MONTHLY || null,
      rewrite_yearly: env.WAFFO_PRODUCT_REWRITE_YEARLY || null,
      pro_monthly: env.WAFFO_PRODUCT_PRO_MONTHLY || null,
      pro_yearly: env.WAFFO_PRODUCT_PRO_YEARLY || null,
    },
  });
}

// GET /api/pay/checkout?plan=pro|pro-annual — creates a Waffo checkout
// session for the tier's product and sends the browser to Waffo's hosted
// checkout page. A signed-in buyer gets an authenticated session attributed
// to their account; everyone else an anonymous one.
// GET /api/pay/checkout?plan=rewrite — creates a Waffo checkout session for
// the tier's product and sends the browser to Waffo's hosted checkout page.
// Checkout needs an account: a signed-out browser is redirected to Google
// sign-in with the checkout as its returnTo (a script gets 401 + the sign-in
// URL). The order is recorded as pending before the redirect — bound to the
// buyer, the tier and the page they came from — so /api/pay/return sends
// them back to that page and the webhook grants the tier to the right
// account.
async function handlePayCheckout(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405);
  const wantsPage = (request.headers.get("Accept") ?? "").includes("text/html") || request.headers.get("Sec-Fetch-Mode") === "navigate";
  const redirect = (location) => new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
  if (!paymentConnected(env)) {
    return wantsPage
      ? redirect("/pricing/")
      : json({ error: "waffo_not_connected", message: "Paid plans aren't open yet — the checker is free to use while sign-up is prepared." }, 503);
  }
  const url = new URL(request.url);
  const planKey = String(url.searchParams.get("plan") ?? "").trim().toLowerCase().replace(/_/g, "-");
  const productId = productIdFor(env, planKey);
  if (!productId) {
    const isTierName = planKey === "rewrite" || planKey.startsWith("rewrite-") || planKey === "pro" || planKey.startsWith("pro-");
    if (isTierName) {
      return wantsPage
        ? redirect("/pricing/")
        : json({ error: "waffo_not_connected", message: "This plan isn't open for sale yet — its store product is not configured." }, 503);
    }
    return wantsPage
      ? redirect("/pricing/")
      : json({ error: "bad_request", message: "Unknown plan. Pick a plan on the pricing page." }, 400);
  }
  const user = await signedInUser(env, request);
  if (!user) {
    const signInUrl = `/api/auth/google/start?returnTo=${encodeURIComponent(`/api/pay/checkout?plan=${planKey}`)}`;
    return wantsPage
      ? redirect(signInUrl)
      : json(
          { error: "sign_in_required", message: "Sign in with Google first — checkout continues from where you left off.", sign_in_url: signInUrl },
          401,
        );
  }
  // The page the buyer came from (site-relative), kept on the order so the
  // return link sends them back to it.
  let refererPath = "";
  try {
    refererPath = new URL(request.headers.get("referer") ?? "").pathname;
  } catch {
    refererPath = "";
  }
  const returnTo = safeReturnTo(url.searchParams.get("page")) ?? safeReturnTo(refererPath) ?? "/pricing/";
  const tier = tierForProduct(env, productId);
  // Our own opaque merchant reference, persisted before the redirect and
  // echoed back by the provider's success URL.
  const ref = `ord_${crypto.randomUUID().replace(/-/g, "")}`;
  const client = payClient(env);
  let checkoutUrl = "";
  try {
    const result = await client.checkout.authenticated.create({
      productId,
      currency: "USD",
      buyerIdentity: `user_${user.id}`,
      buyerEmail: user.email || undefined,
      successUrl: `${url.origin}/api/pay/return?order=${encodeURIComponent(ref)}`,
    });
    checkoutUrl = result?.checkoutUrl ?? "";
  } catch (error) {
    console.error(`pay_checkout_error: ${error?.message ?? error}`);
  }
  if (!checkoutUrl) {
    return wantsPage
      ? redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}checkout=error`)
      : json({ error: "checkout_failed", message: "The payment provider did not open a checkout session. Please try again." }, 502);
  }
  try {
    await runSql(
      env,
      `INSERT INTO orders (user_id, email, provider_ref, tier, status, period_end, event_id, return_to, created_at)
       VALUES (?, ?, ?, ?, 'pending', NULL, NULL, ?, ?)`,
      user.id,
      (user.email ?? "").trim().toLowerCase(),
      ref,
      tier,
      returnTo,
      new Date().toISOString(),
    );
  } catch (error) {
    // An order row that cannot be written must not strand the buyer: the
    // webhook still grants by buyer identity, so log and let them through.
    console.error(`pay_order_row_error: ${error?.message ?? error}`);
  }
  return redirect(checkoutUrl);
}
// GET /api/pay/return — Waffo sends the buyer's browser here after checkout.
// A browser goes back to the page the checkout was opened from with
// ?checkout=success; that page then asks /api/pay/plan until the webhook has
// granted the plan. A script calling this route gets the order's status.
async function handlePayReturn(request, env) {
  const url = new URL(request.url);
  const ref = String(url.searchParams.get("order") ?? url.searchParams.get("session_id") ?? "");
  const wantsPage = (request.headers.get("Accept") ?? "").includes("text/html") || request.headers.get("Sec-Fetch-Mode") === "navigate";
  const redirect = (location) => new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
  if (!ref) {
    return wantsPage ? redirect("/pricing/?checkout=success") : json({ error: "bad_request" }, 400);
  }
  let row = null;
  try {
    row = await firstRow(env, `SELECT status, return_to FROM orders WHERE provider_ref = ?`, ref);
  } catch {
    row = null;
  }
  const base = row?.return_to ?? "/pricing/";
  const back = `${base}${base.includes("?") ? "&" : "?"}checkout=success`;
  if (wantsPage) return redirect(back);
  return json({ status: row?.status === "active" ? "granted" : row?.status ?? "pending" });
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
  // Keys unbound: nothing can be verified, so nothing may be granted — the
  // same definitive 400 the wrong-signature path answers (backend-contract).
  if (!client) return json({ error: "invalid_signature" }, 400);
  const signature = request.headers.get("X-Waffo-Signature") ?? "";
  let event;
  try {
    event = client.webhooks.verify(raw, signature, { environment: payKeys(env).test ? "test" : "prod" });
  } catch {
    return json({ error: "invalid_signature" }, 400);
  }
  // Retention: an unconverted checkout row goes after 7 days; active rows
  // (the entitlement) and refund rows (the audit) are kept.
  try {
    await runSql(env, `DELETE FROM orders WHERE status = 'pending' AND created_at IS NOT NULL AND created_at < ?`, new Date(Date.now() - 7 * DAY_MS).toISOString());
  } catch {}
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
  const tier = tierForProduct(env, productId) || String(event?.tier ?? "");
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
    // An unknown product grants nothing: acknowledge without side effects.
    if (!tier) return json({ ok: true, ignored: "unknown_product" });
    const days = /_(yearly|annual)$/.test(tier) ? 365 : 31;
    const periodEnd = new Date(Date.now() + days * DAY_MS).toISOString();
    await runSql(
      env,
      `INSERT INTO orders (user_id, email, provider_ref, tier, status, period_end, event_id, created_at) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)
       ON CONFLICT (provider_ref) DO UPDATE SET status = 'active', period_end = ?, event_id = ?`,
      userId > 0 ? userId : null,
      buyerEmail,
      orderId,
      tier,
      periodEnd,
      eventId,
      new Date().toISOString(),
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
    return wantsPage ? redirect(signInUrl) : json({ error: "no_buyer_cookie", sign_in_url: signInUrl }, 401);
  }
  const order = await activeOrder(env, user);
  // Free plan: the pricing page's manage-or-cancel entry is the landing.
  if (!order) return redirect("/pricing/");
  if (!paymentConnected(env)) return wantsPage ? redirect("/pricing/") : json({ error: "waffo_not_connected" }, 503);
  const client = payClient(env);
  // A subscriber opens the provider's own customer portal for this store,
  // under the same buyer identity checkout used; if it cannot be opened the
  // pricing page's manage-or-cancel section is the fallback landing.
  let portalUrl = "";
  try {
    const openPortal = client.customers?.createCustomerPortalLink ?? client.createCustomerPortalLink;
    const link = typeof openPortal === "function"
      ? await openPortal.call(client, { storeId: String(env.WAFFO_STORE_ID ?? ""), buyerIdentity: `user_${user.id}` })
      : null;
    portalUrl = String(link?.portalUrl ?? "");
  } catch (error) {
    console.error(`pay_portal_error: ${error?.message ?? error}`);
  }
  return portalUrl ? redirect(portalUrl) : redirect("/pricing/");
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
      case "/api/rewrite":
        return await handleRewrite(request, env);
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
        return await handlePayReturn(request, env);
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
