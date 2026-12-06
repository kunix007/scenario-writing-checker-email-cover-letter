// Measures the checker itself: the same input scores the same twice, a badly
// written letter scores lower than a well-written one, and the keyword match
// reflects the job description actually pasted. Run against the deployed URL.
import { chromium } from "playwright";

const URL = process.env.SHIPSITE_URL ?? "http://localhost:8787";
const checks = [];
const ok = (name, cond, value, unit, detail, bounds) => {
  checks.push({ name, ok: !!cond, value, unit, detail, bounds });
  if (!cond) process.exitCode = 1;
};

const good = `Dear Hiring Manager,

I am applying for the Content Producer role at Meridian Labs. For four years I have written explainers for a research group, run its editorial calendar and edited contributor drafts. Two of my articles were picked up by a national outlet and brought in a third of our newsletter subscribers.

Your posting asks for clear writing about technical research, editorial planning and strong editing — exactly the work I do with engineers every week. I would welcome the chance to talk.

Sincerely,
Robin Hale`;
const bad = "hey!! i wanna join ur team lol. im a hard worker and a team player and really passionate about stuff and detail-oriented and a self-starter. i am responsible for many things. gimme the job ok thanks gonna hear from u soon";

const scoreOf = async (page, letter, job) => {
  await page.goto(URL + "/", { waitUntil: "domcontentloaded" });
  await page.locator("#letter").fill(letter);
  await page.locator("#job-description").fill(job);
  await page.locator("section#check button.btn-primary").click();
  await page.locator(".tool-result").waitFor({ state: "visible", timeout: 120000 });
  return Number(await page.locator(".tool-score-number").first().textContent());
};

const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const job = "Content Producer — Meridian Labs. Write explainers about technical research, run the editorial calendar, edit drafts from contributors, collaborate with engineers. 3+ years of writing experience, strong editing.";
const s1 = await scoreOf(page, good, job);
const s2 = await scoreOf(page, good, job);
ok("deterministic-score", s1 === s2, s1, "score", `second run ${s2}`, { min: 0, max: 100 });
const sBad = await scoreOf(page, bad, job);
ok("bad-letter-scores-lower", sBad < s1, sBad, "score", `good ${s1} vs bad ${sBad}`, { max: s1 });
// Keyword match: remove every job term from the letter and the tool should
// flag the mismatch.
const unrelated = `Dear Hiring Manager,

I am writing about the opening at your company. I have worked in offices for years and learned a great deal. I am diligent and pleasant, and my previous manager can vouch for me. I hope you will consider my application and look forward to your reply.

Sincerely,
Robin Hale`;
await page.locator("#letter").fill(unrelated);
await page.locator("#job-description").fill(job);
await page.locator("section#check button.btn-primary").click();
await page.locator(".tool-result").waitFor({ state: "visible", timeout: 120000 });
const findings = (await page.locator(".tool-findings li strong").allTextContents()).join("; ");
ok("keyword-mismatch-flagged", /job's language|matched|keyword/i.test(findings), /job's language|matched|keyword/i.test(findings) ? 1 : 0, "flag", findings.slice(0, 120), { min: 1 });
await b.close();
for (const c of checks) console.log("MEASURE " + JSON.stringify(c));
