// The site's /api routes (backend-contract.md). worker.mjs dispatches
// /api/* here before it serves the built pages.
//
// Letters and job descriptions are processed in the cloud for that one job
// only: nothing a visitor pastes is ever written to D1, a log or a secret.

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

async function activeOrder(env, userId) {
  const row = await firstRow(
    env,
    `SELECT tier, period_end FROM orders WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1`,
    userId,
  );
  if (!row) return null;
  if (row.period_end && row.period_end < new Date().toISOString()) {
    await runSql(env, `UPDATE orders SET status = 'expired' WHERE user_id = ? AND status = 'active' AND period_end < ?`, userId, new Date().toISOString());
    return null;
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

const SYSTEM_PROMPT = `You are a hiring manager and cover-letter reviewer. You get a cover letter and the job description it targets. Score the letter 0-100 and answer ONLY with a JSON object, no prose around it, shaped exactly like this:
{"score": 0-100 integer, "verdict": "strong" | "needs work" | "rewrite", "summary": "2-3 sentences: the one thing to fix first", "dimensions": [{"dimension": "Length", "score": 0-10, "notes": ["specific, actionable note"]}, {"dimension": "Structure", ...}, {"dimension": "Tone", ...}, {"dimension": "Job keywords", ...}], "keywords": ["job-description keywords the letter is missing"]}
Score Length on fit (a full page, neither a paragraph nor two pages), Structure on paragraph flow and a clear opening/closing, Tone on professionalism and specificity, Job keywords on how many concrete requirements from the job description the letter evidences. Notes must quote or point at the letter's own wording. If the job description is "(none pasted)", score the letter on its own professional quality — Length, Structure and Tone — score Job keywords on how clearly the letter names and evidences the role it answers, and return "keywords": [].`;

async function callGemini(env, letter, jobDescription) {
  const userMessage = `JOB DESCRIPTION:\n${jobDescription || "(none pasted)"}\n\nCOVER LETTER:\n${letter}`;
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
          { role: "system", content: SYSTEM_PROMPT },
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
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
      readText: (data) => data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "",
    });
  }
  if (!lanes.length) return { notConnected: true };
  // The providers throw sporadic 503 "high demand" and empty answers; one
  // short retry per lane on a transient failure keeps a visitor's check from
  // dying on a spike that lasts a second. The whole loop runs against a hard
  // deadline so a hung provider socket can never leave the visitor's button
  // spinning without an answer — past the deadline the check fails fast with
  // a clear error instead.
  const deadline = Date.now() + 9500;
  let lastError = new Error("llm_unreachable");
  for (const lane of lanes) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1200));
      const remainingMs = deadline - Date.now();
      if (remainingMs < 1500) throw lastError;
      let response;
      try {
        response = await fetch(lane.url, {
          method: "POST",
          headers: lane.headers,
          body: lane.body,
          signal: AbortSignal.timeout(remainingMs),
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
  const jobDescription = typeof body?.job_description === "string" ? body.job_description.trim() : "";
  if (!letter) return json({ error: "empty_letter", message: "Paste your cover letter first — the checker scores the letter you give it." }, 400);
  // An empty job description is allowed (the email-style preset checks the
  // letter on its own); the prompt tells the model how to score that case.
  if (letter.length > MAX_CHARS || jobDescription.length > MAX_CHARS) {
    return json({ error: "too_long", message: `Each field holds up to ${MAX_CHARS.toLocaleString("en-US")} characters.` }, 413);
  }

  const user = await signedInUser(env, request);
  const order = user ? await activeOrder(env, user.id) : null;
  const allowance = await allowanceFor(env, user, order);
  const scope = user ? "account" : "visitor";
  const scopeId = user ? String(user.id) : await visitorFingerprint(request, env);
  const usedRow = await firstRow(env, `SELECT count FROM usage_counts WHERE scope = ? AND scope_id = ? AND period_key = ?`, scope, scopeId, allowance.periodKey);
  const used = usedRow?.count ?? 0;
  if (used >= allowance.allowance) {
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
    );
  }

  let result;
  try {
    const outcome = await callGemini(env, letter, jobDescription);
    if (outcome.notConnected) {
      return json({ error: "api_key_missing", message: "The checker's scoring service is not configured yet — the site's API key is missing. Please try again later." }, 503);
    }
    result = outcome.verdict;
  } catch (error) {
    console.error(`check_failed: ${error?.message ?? error}`);
    return json({ error: "check_failed", message: "The checker couldn't score this letter — please try again later." }, 503);
  }

  // The count moves only once the provider answered: a failed call costs
  // the visitor nothing.
  await runSql(
    env,
    `INSERT INTO usage_counts (scope, scope_id, period_key, count) VALUES (?, ?, ?, 1)
     ON CONFLICT (scope, scope_id, period_key) DO UPDATE SET count = count + 1`,
    scope,
    scopeId,
    allowance.periodKey,
  );
  return json({
    ok: true,
    tier: allowance.tier,
    used: used + 1,
    remaining: Math.max(0, allowance.allowance - used - 1),
    result,
  });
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
  const order = await activeOrder(env, user.id);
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
  const me = await handleMe(request, env);
  const meData = await me.json();
  const plans = (await env.DB.prepare(`SELECT tier, allowance, billing_period, price_cents FROM plans`).all()).results ?? [];
  return json({ ...meData, plans, keysBound: paymentConnected(env) });
}

// Waffo: the preview Worker charges with the store's test keys, the production
// Worker with the live ones (the wrangler environments bind which). Read the
// Worker's own secrets truthfully — never hardcoded.
function paymentConnected(env) {
  return Boolean(
    (env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY) ||
      (env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY),
  );
}

async function handlePayCheckout(request, env) {
  // A browser clicking a buy button must never land on raw JSON. When payment
  // is not connected yet, a navigation is sent back to the pricing page (which
  // explains the coming-soon state in plain words); the page's own fetch calls
  // still get the JSON 503 they read.
  const wantsPage = (request.headers.get("Accept") ?? "").includes("text/html") || request.headers.get("Sec-Fetch-Mode") === "navigate";
  if (!paymentConnected(env)) {
    if (wantsPage) {
      return new Response(null, { status: 302, headers: { Location: "/pricing/?checkout=soon", "Cache-Control": "no-store" } });
    }
    return json({ error: "payment_not_connected", message: "Paid plans aren't open yet — the checker is free to use while sign-up is prepared." }, 503);
  }
  if (wantsPage) {
    return new Response(null, { status: 302, headers: { Location: "/pricing/?checkout=soon", "Cache-Control": "no-store" } });
  }
  return json({ error: "payment_not_connected" }, 503);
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
  const secret = env.PAYMENT_WEBHOOK_SECRET;
  const signature = request.headers.get("X-Webhook-Signature") ?? "";
  let expected = "";
  if (secret) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
    expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  if (!secret || !signature || signature !== expected) return json({ error: "invalid_signature" }, 400);
  const event = JSON.parse(raw || "{}");
  const type = String(event.type ?? "");
  const orderId = String(event.order_id ?? event.id ?? "");
  if (!orderId) return json({ error: "missing_order" }, 400);
  const orderRow = await firstRow(env, `SELECT user_id FROM orders WHERE provider_ref = ?`, orderId);
  const userId = orderRow?.user_id ?? Number(event.user_id ?? 0);
  if (!userId) return json({ error: "unknown_order" }, 404);
  const userRow = await firstRow(env, `SELECT id FROM users WHERE id = ?`, userId);
  if (!userRow) return json({ error: "unknown_order" }, 404);
  const amountUsd = Number(event.amount_usd ?? 0);
  if (type.includes("refund")) {
    await runSql(env, `UPDATE orders SET status = 'refunded' WHERE provider_ref = ?`, orderId);
    await runSql(
      env,
      `INSERT OR IGNORE INTO orders (user_id, provider_ref, tier, status, event_id) VALUES (?, ?, ?, 'refund_event', ?)`,
      userId,
      `${orderId}:refund:${event.event_id ?? ""}`,
      String(event.tier ?? ""),
      String(event.event_id ?? orderId),
    );
  } else if (type.includes("cancel")) {
    await runSql(env, `UPDATE orders SET status = 'cancelled' WHERE provider_ref = ?`, orderId);
  } else {
    const periodEnd = new Date(Date.now() + 31 * DAY_MS).toISOString();
    await runSql(
      env,
      `INSERT INTO orders (user_id, provider_ref, tier, status, period_end, event_id) VALUES (?, ?, ?, 'active', ?, ?)
       ON CONFLICT (provider_ref) DO UPDATE SET status = 'active', period_end = ?, event_id = ?`,
      userId,
      orderId,
      String(event.tier ?? "pro_monthly"),
      periodEnd,
      String(event.event_id ?? ""),
      periodEnd,
      String(event.event_id ?? ""),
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
  const order = await activeOrder(env, user.id);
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
        // The Worker picks its payment keys by environment (preview charges
        // the test keys, production the live ones), so the mode the checkout
        // charges with is the environment it runs in.
        return json({ keysBound: paymentConnected(env), mode: env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test" });
      default:
        return json({ error: "not_found" }, 404);
    }
  } catch (error) {
    console.error(`api_error ${path}: ${error?.stack ?? error}`);
    return json({ error: "internal_error" }, 500);
  }
}
