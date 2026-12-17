"use client";

// The cover letter checker, the site's product. Two inputs (the letter and
// the job description), one primary action. Pressing it always computes an
// instant pre-check in the browser (real rules, zero cost) and then asks the
// site's Worker (POST /api/check) for the full AI check.

import { useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import { formatMessage } from "@/lib/ui-strings";
import { nextAttemptId, track } from "@/lib/analytics";
import { PaywallMoments, OfferCard, LimitCard, WaitCompare } from "@/components/Paywall";
import { usePayReady } from "./PayGate";
import { ENTRY_OFFER, PLAN_LIMITS } from "@/lib/entry-offer";
import { templateById } from "@/lib/templates";
export type CheckToolProps = {
  t: UiStrings;
  /** When false (the email preset), the check runs without a job description. */
  requireJob?: boolean;
  /** Are paid sales live? Fed from the site config's publicSalesAllowed by the mounting page.
   * When false, the offer cards show a disabled coming-soon line instead of a checkout link. */
  salesLive?: boolean;
};

const MAX_CHARS = 15000;

// The "Try a sample letter" demo inputs: a realistic ~290-word draft with the
// kind of flaws the checker flags (filler phrases, a loose match to the
// posting) and a matching job description, so a visitor can see a real scored
// result without pasting anything. Plain strings on purpose — the button only
// fills the two fields and runs the existing check; nothing extra is fetched.
const SAMPLE_LETTER = `Dear Hiring Manager,

I am writing to express my interest in the Marketing Coordinator position at Ridgeline Media. I have wanted to work in marketing since college, and your company seems like a really great place to do it. I am a hard worker and a team player, and I have always been passionate about social media.

In my current role I am responsible for scheduling posts for our social media accounts and helping with our weekly email newsletters. I also help keep our publishing schedule organized, and last quarter I supported a small campaign that brought in about 400 new newsletter signups, which I was very excited about.

I am organized and I enjoy keeping projects moving, and my coworkers often ask me to review their emails before they send them, which I take as a compliment. During a previous internship I updated pages in WordPress and proofread every post before it went live, and since then I have been teaching myself analytics tools on my own. I am happiest when a messy list of tasks becomes a plan that everyone can follow.

Outside of work I run a small book blog where I post twice a month. It has taught me a lot about writing for an audience and sticking to a publishing schedule, and I would bring that same consistency to Ridgeline Media every day.

I do not have direct experience with paid advertising yet, but I am a fast learner and I would love the chance to grow that skill on your team. I am applying to a few other positions as well, but yours is definitely one of my top choices.

Thank you for your time and consideration. I look forward to hearing from you.

Sincerely,
Jordan Ellis`;

const SAMPLE_JOB = `Position: Marketing Coordinator at Ridgeline Media (Portland, OR — hybrid)

About the role
We are hiring a marketing coordinator to support campaigns from planning through reporting. You will work with the marketing manager and the design team to schedule social media posts, draft email newsletters, and keep the content calendar moving.

What you will do
- Schedule and publish social media posts across Instagram, LinkedIn and Facebook
- Draft email newsletters in Mailchimp and report on opens and clicks
- Maintain the content calendar and coordinate blog publishing
- Track campaign performance in Google Analytics and prepare monthly reports
- Help plan webinars and in-person events

What we are looking for
- One to three years of experience in marketing or communications
- Familiarity with Mailchimp and Google Analytics
- Sharp writing and careful proofreading
- Comfortable coordinating several projects at once and meeting deadlines`;


type Precheck = {
  score: number;
  findings: { title: string; detail: string }[];
  matched: string[];
  missing: string[];
};

type FullCheck = {
  score: number;
  dimensions: { dimension: string; score: number; notes: string[] }[];
  summary: string;
};

const STOPWORDS = new Set(
  "the a an and or but if to of in on for with at by from as is are was were be been being will would can could should may might must you your yours we our us they their them he she his her it its this that these those i me my mine not no do does did done have has had having will there here what which who whom how when where why all any each other more most some such only own same than too very just about into over under again further then once your you're with without within work working role position job company team candidate experience years strong ability able plus preferred requirements responsibilities qualifications benefits salary apply application please include new using use used help helps need needs make makes also across per via up out".split(
    " ",
  ),
);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'+-]*/g) ?? []).filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function keywordList(text: string): string[] {
  const counts = new Map<string, number>();
  const isKeyword = (w: string) => w.length > 2 && !STOPWORDS.has(w);
  // Walk the raw word sequence: pairs must be truly adjacent in the posting,
  // so a phrase like "registered nurse" is counted while junk pairs that only
  // form after stopwords are dropped ("hiring registered", "license five").
  const raw = text.toLowerCase().match(/[a-z][a-z'+-]*/g) ?? [];
  for (const w of raw) if (isKeyword(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  // The posting's own two-word phrases ("registered nurse", "patient care")
  // are the terms a letter most needs to echo — weight them above singles so
  // they always surface in the chips.
  for (let i = 0; i + 1 < raw.length; i++) {
    const a = raw[i];
    const b = raw[i + 1];
    if (!isKeyword(a) || !isKeyword(b)) continue;
    const pair = `${a} ${b}`;
    counts.set(pair, (counts.get(pair) ?? 0) + 3);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([w]) => w);
}

const CASUAL = [
  ["gonna", "Spell out “going to” — casual contractions read as careless in a letter."],
  ["wanna", "Spell out “want to” — a hiring manager reads “wanna” as sloppy."],
  ["kinda", "“Kind of” said carelessly: write it out or cut the hedge."],
  ["stuff", "“Stuff” is vague — name the concrete things you did."],
  ["awesome", "“Awesome” is chat language — pick a precise word for what impressed you."],
  ["lol", "Text-speak has no place in an application."],
] as const;

const FILLER = [
  ["team player", "“Team player” is claimed by everyone — show one collaboration instead."],
  ["hard worker", "“Hard worker” is asserted, not shown — give one result you delivered."],
  ["detail-oriented", "Show attention to detail with one precise fact, not the phrase itself."],
  ["self-starter", "“Self-starter” says nothing a result wouldn't say better."],
  ["responsible for", "“Responsible for” hides your impact — say what you achieved."],
  ["passionate about", "Everyone is passionate — say what you built or shipped."],
] as const;

function runPrecheck(letter: string, job: string): Precheck {
  const findings: { title: string; detail: string }[] = [];
  let score = 100;
  const words = letter.trim().split(/\s+/).filter(Boolean);
  const lower = letter.toLowerCase();

  if (!/(^|\n)\s*(dear|hello|hi|to the hiring|good morning|good afternoon)/i.test(letter)) {
    findings.push({ title: "No salutation", detail: "Open with “Dear Hiring Manager” or a named reader — letters that skip it read as mass-mailed." });
    score -= 12;
  }
  if (!/(sincerely|best regards|kind regards|regards|thank you for your (time|consideration)|look forward to)/i.test(letter)) {
    findings.push({ title: "No closing or ask", detail: "Close with a sign-off and an explicit ask — usually a line requesting an interview." });
    score -= 12;
  }
  if (words.length < 120) {
    findings.push({ title: "Very short", detail: `The letter runs about ${words.length} words; hiring managers expect roughly 250–400. Say more about one relevant result.` });
    score -= 15;
  } else if (words.length > 600) {
    findings.push({ title: "Too long", detail: `About ${words.length} words — over 500, letters get skimmed. Cut to one page.` });
    score -= 10;
  }
  for (const [phrase, note] of CASUAL) {
    if (new RegExp(`\\b${phrase}\\b`, "i").test(lower)) {
      findings.push({ title: `Casual phrasing: “${phrase}”`, detail: note });
      score -= 4;
    }
  }
  for (const [phrase, note] of FILLER) {
    if (lower.includes(phrase)) {
      findings.push({ title: `Filler phrase: “${phrase}”`, detail: note });
      score -= 3;
    }
  }
  if (/!{2,}/.test(letter)) {
    findings.push({ title: "Repeated exclamation marks", detail: "Multiple “!!” marks read as shouty in professional writing — one, at most." });
    score -= 3;
  }

  const keywords = keywordList(job);
  const letterTokens = new Set(tokenize(letter));
  const hasKeyword = (k: string) => (k.includes(" ") ? k.split(" ").every((w) => letterTokens.has(w)) : letterTokens.has(k));
  const matched = keywords.filter(hasKeyword);
  const missing = keywords.filter((k) => !hasKeyword(k));
  const coverage = keywords.length ? matched.length / keywords.length : 1;
  if (coverage < 0.3 && keywords.length >= 6) {
    findings.push({ title: "Letter doesn't speak the job's language", detail: "Few of the job description's key terms appear in your letter — mirror its words where they're true of you." });
    score -= 20;
  } else if (coverage < 0.6 && keywords.length >= 6) {
    findings.push({ title: "Loosely matched to the job", detail: "Some of the posting's key terms are missing. Work the accurate ones in naturally." });
    score -= 10;
  }

  return { score: Math.max(0, Math.min(100, score)), findings, matched, missing };
}

export function CheckTool({ t, requireJob = true, salesLive = false }: CheckToolProps) {
  // The offer cards sell only when the backend reports the plan ready
  // (GET /api/pay/plan's sales_live): the config's publicSalesAllowed alone
  // is not enough. Until it answers, the cards show their coming-soon state.
  const payReady = usePayReady();
  const salesGate = salesLive && payReady === true;
  const [letter, setLetter] = useState("");
  const [job, setJob] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState(0);
  const [precheck, setPrecheck] = useState<Precheck | null>(null);
  const [full, setFull] = useState<FullCheck | null>(null);
  const [beforeScore, setBeforeScore] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [quota, setQuota] = useState(false);
  const [requested, setRequested] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const attemptRef = useRef<string | null>(null);
  const statusRef = useRef<"idle" | "working" | "done" | "error">("idle");
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  // A template link from the guide (/?template=<id>#check) lands the chosen
  // template in the letter field, ready to adapt against the pasted posting.
  // Applied once, on mount, before any other effect touches the field.
  const templateAppliedRef = useRef(false);
  useEffect(() => {
    if (templateAppliedRef.current) return;
    templateAppliedRef.current = true;
    const id = new URLSearchParams(window.location.search).get("template");
    if (!id) return;
    const tpl = templateById(id);
    if (tpl) setLetter(tpl.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = letter.trim().length > 0 && letter.length + job.length <= MAX_CHARS;

  const start = async (letterOverride?: string, jobOverride?: string) => {
    // The sample button passes the new text straight in: its setState calls
    // have not landed yet by the time start runs, so state would still be
    // empty here.
    const letterText = letterOverride ?? letter;
    const jobText = jobOverride ?? job;
    const clearResult = () => {
      setPrecheck(null);
      setFull(null);
      setBeforeScore(null);
      setRequested(false);
    };
    if (letterText.trim().length === 0) {
      setError(t.errorEmptyLetter);
      setStatus("error");
      setQuota(false);
      clearResult();
      document.getElementById("letter")?.focus();
      return;
    }
    if (jobText.trim().length === 0) {
      if (requireJob) {
        setError(t.errorEmptyJob);
        setStatus("error");
        setQuota(false);
        clearResult();
        document.getElementById("job-description")?.focus();
        return;
      }
      // The email preset: no job description pasted, so the instant pre-check
      // runs alone in the browser and nothing is sent anywhere.
      setError("");
      setQuota(false);
      const emailOnlyScore = full?.score ?? precheck?.score ?? null;
      const firstOnly = attemptRef.current === null;
      const onlyId = attemptRef.current ?? nextAttemptId();
      attemptRef.current = onlyId;
      track("task_start", firstOnly ? { attempt_id: onlyId } : { attempt_id: onlyId, retry: true });
      if (precheck !== null) track("tool_job", { next: "retry", attempt_id: onlyId });
      setBeforeScore(emailOnlyScore);
      setPrecheck(runPrecheck(letterText, ""));
      setFull(null);
      setStatus("working");
      setProgress(40);
      setStage(t.progressReading);
      window.setTimeout(() => {
        setProgress(100);
        setStage("");
        setStatus("done");
        statusRef.current = "done";
        track("task_complete", { attempt_id: onlyId, partial: true });
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 800);
      return;
    }
    if (letterText.length + jobText.length > MAX_CHARS) {
      setError(formatMessage(t.errorTooLong, { limit: MAX_CHARS.toLocaleString() }));
      setStatus("error");
      setQuota(false);
      clearResult();
      return;
    }
    setError("");
    setQuota(false);
    const previousScore = full?.score ?? precheck?.score ?? null;
    const firstAttempt = attemptRef.current === null;
    const attemptId = attemptRef.current ?? nextAttemptId();
    attemptRef.current = attemptId;
    track("task_start", firstAttempt ? { attempt_id: attemptId } : { attempt_id: attemptId, retry: true });
    if (precheck !== null) track("tool_job", { next: "retry", attempt_id: attemptId });
    setStatus("working");
    setRequested(true);
    setBeforeScore(previousScore);
    const pre = runPrecheck(letterText, jobText);
    setPrecheck(pre);
    setProgress(5);
    setStage(t.progressReading);
    const ticks = [40, 70, 90].map((value, index) => {
      const texts = [t.progressReading, t.progressComparing, t.progressScoring];
      return window.setTimeout(() => {
        setProgress(value);
        setStage(texts[index] ?? "");
      }, 350 + index * 900);
    });
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ letter: letterText, job_description: jobText }),
      });
      ticks.forEach((tick) => window.clearTimeout(tick));
      if (res.status === 429) {
        setQuota(true);
        setStatus("done");
        statusRef.current = "done";
        track("task_complete", { attempt_id: attemptId, partial: true });
        setProgress(100);
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }
      if (res.status === 503) {
        setError(t.errorNotConnected);
        setStatus("done");
        setProgress(100);
        track("task_error", { attempt_id: attemptId, reason: "not_connected" });
        // The pre-check result above is a real result the visitor keeps and
        // uses, so the task completed for them even though the full AI check
        // is not wired up yet (the 429 and email-only paths do the same).
        track("task_complete", { attempt_id: attemptId, partial: true, reason: "not_connected" });
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { result?: FullCheck | null };
      setFull(data?.result ?? null);
      setStatus("done");
      setProgress(100);
      track("task_complete", { attempt_id: attemptId, partial: false, score: data?.result?.score ?? null });
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch {
      ticks.forEach((tick) => window.clearTimeout(tick));
      setError(t.errorNetwork);
      setStatus("done");
      setProgress(100);
      track("task_error", { attempt_id: attemptId, reason: "network_or_server_error" });
        // The pre-check score above stays on the page and downloads, so the
        // visitor's task still completed, degraded (the 429 and 503 paths do
        // the same for their own failure reasons).
        track("task_complete", { attempt_id: attemptId, partial: true, reason: "server_error" });
    }
  };

  const rootRef = useRef<HTMLElement>(null);

  const scoreValue = full?.score ?? precheck?.score ?? null;
  const scoreSource = full ? t.fullTitle : precheck ? t.precheckTitle : "";
  const surfaceState = scoreValue !== null ? "result" : error ? "validation_error" : undefined;

  // The report a visitor can download: every score and finding the result
  // shows, as plain text, served to the export link below as a Blob URL.
  const reportText = useMemo(() => {
    if (scoreValue === null) return "";
    const lines: string[] = [full ? t.fullTitle : t.precheckTitle, `${t.scoreLabel}: ${scoreValue}/100`];
    if (full?.summary) lines.push("", `${t.summaryTitle}:`, full.summary);
    if (full?.dimensions?.length) {
      lines.push("", `${t.dimensionHeader}:`);
      for (const d of full.dimensions) {
        lines.push(`- ${d.dimension}: ${d.score}/100`);
        for (const n of d.notes ?? []) lines.push(`  - ${n}`);
      }
    }
    if (precheck?.findings.length) {
      lines.push("", `${t.findingsTitle}:`);
      for (const f of precheck.findings) lines.push(`- ${f.title}: ${f.detail}`);
    }
    if (precheck?.matched.length) lines.push("", `${t.matchedTitle}: ${precheck.matched.join(", ")}`);
    if (precheck?.missing.length) lines.push("", `${t.missingTitle}: ${precheck.missing.join(", ")}`);
    return lines.join("\n");
  }, [t, full, precheck, scoreValue]);
  const [reportUrl, setReportUrl] = useState("");
  useEffect(() => {
    if (!reportText) {
      setReportUrl("");
      return;
    }
    const url = URL.createObjectURL(new Blob([reportText], { type: "text/plain;charset=utf-8" }));
    setReportUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [reportText]);

  return (
    <PaywallMoments>
    <section ref={rootRef} id="check" className="tool-card" aria-label={t.checkReady} data-capability="cover-letter-check" data-operation="text-transform" data-state={surfaceState}>
      <div className="tool-inputs">
      <div className="tool-field">
        <label htmlFor="letter">{t.toolLetterLabel}</label>
        <textarea
          id="letter" data-tool-input="letter"
          className="textarea"
          value={letter}
          onChange={(e) => setLetter(e.target.value)}
          placeholder={t.toolLetterPlaceholder}
          rows={9}
          maxLength={MAX_CHARS}
        />
      </div>
      <div className="tool-field">
        <label htmlFor="job-description">{t.toolJobLabel}</label>
        <textarea
          id="job-description" data-tool-input="job-description"
          className="textarea"
          value={job}
          onChange={(e) => setJob(e.target.value)}
          placeholder={t.toolJobPlaceholder}
          rows={5}
          maxLength={MAX_CHARS}
        />
      </div>
      <button
        ref={buttonRef}
        type="button"
        data-jtbd-action="full-check"
        className={`btn btn-primary tool-primary${ready ? "" : " btn-not-ready"}`}
        aria-disabled={!ready ? "true" : undefined}
        onClick={() => start()}
      >
        {status === "working" ? t.checkWorking : ready ? t.checkReady : t.checkNotReady}
      </button>
      {status !== "working" ? (
      <p className="tool-sample">
        <button
          type="button"
          className="btn btn-outline"
          data-jtbd-action="sample"
          onClick={() => {
            setLetter(SAMPLE_LETTER);
            setJob(SAMPLE_JOB);
            void start(SAMPLE_LETTER, SAMPLE_JOB);
          }}
        >
          Try a sample letter
        </button>{" "}
        — loads a realistic draft and posting and runs the check straight away.
      </p>
      ) : null}
      {error && scoreValue === null ? (
        <div className="tool-result">
          <p role="alert" className="tool-error">{error}</p>
        </div>
      ) : error ? (
        <p role="alert" className="tool-error">{error}</p>
      ) : null}
      {status === "working" ? (
        <div className="tool-progress">
          <p>{stage}</p>
          <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="score-bar">
            <span style={{ width: `${progress}%` }} />
          </div>
          <WaitCompare
            offer={ENTRY_OFFER}
            title={t.waitTitle}
            freeSeconds={null}
            paidSeconds={null}
            freeLabel={t.waitFreeLabel}
            paidLabel={t.waitPaidLabel}
          />
        </div>
      ) : null}
      </div>
      <div ref={resultRef} aria-live="polite" className="tool-output">
        {scoreValue !== null ? (
          <div className="tool-result" data-tool-output="cover-letter-check">
            <div className="tool-score">
              {beforeScore !== null ? (
                <span className="tool-score-cell tool-score-before">
                  <span className="tool-score-number">{beforeScore}</span>
                  <span className="tool-score-source">{t.scoreBefore}</span>
                </span>
              ) : null}
              <span className="tool-score-cell tool-score-after">
                <span className="tool-score-number">{scoreValue}</span>
                <span className="tool-score-source">{beforeScore !== null ? t.scoreAfter : scoreSource}</span>
              </span>
              {beforeScore !== null ? (
                <span className="tool-score-delta">
                  {formatMessage(t.beforeAfter, {
                    before: beforeScore,
                    after: scoreValue,
                    delta: `${scoreValue - beforeScore < 0 ? "-" : "+"}${Math.abs(scoreValue - beforeScore)}`,
                  })}
                </span>
              ) : null}
            </div>
            <div className="score-bar" aria-hidden="true">
              <span style={{ width: `${scoreValue}%` }} />
            </div>
            {full?.summary ? (
              <div className="tool-summary">
                <h3>{t.summaryTitle}</h3>
                <p>{full.summary}</p>
              </div>
            ) : null}
            {full?.dimensions?.length ? (
              <div className="tool-dimensions">
                <h3>{t.dimensionHeader}</h3>
                <ul>
                  {full.dimensions.map((d) => (
                    <li key={d.dimension}>
                      <span className="tool-dimension-name">{d.dimension}</span>
                      <span className="tool-dimension-score">{d.score}</span>
                      <div className="score-bar score-bar-thin" aria-hidden="true">
                        <span style={{ width: `${d.score}%` }} />
                      </div>
                      {d.notes?.length ? (
                        <ul className="tool-notes">
                          {d.notes.map((n) => (
                            <li key={n}>{n}</li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {precheck?.findings.length ? (
              <div className="tool-findings">
                <h3>{t.findingsTitle}</h3>
                <ul>
                  {precheck.findings.map((f) => (
                    <li key={f.title}>
                      <strong>{f.title}</strong> — {f.detail}
                    </li>
                  ))}
                </ul>
                <p className="tool-note">{requested ? t.precheckNoteSent : t.precheckNote}</p>
              </div>
            ) : null}
            {precheck && precheck.matched.length + precheck.missing.length > 0 ? (
              <div className="tool-keywords">
                <h3>{t.matchedTitle}</h3>
                <ul className="tool-chips">
                  {precheck.matched.map((k) => (
                    <li key={k} className="chip chip-hit">{k}</li>
                  ))}
                </ul>
                {precheck.missing.length ? (
                  <>
                    <h3>{t.missingTitle}</h3>
                    <ul className="tool-chips">
                      {precheck.missing.map((k) => (
                        <li key={k} className="chip chip-miss">{k}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            ) : null}
            {reportUrl ? (
              <p className="tool-note tool-export">
                <a
                  href={reportUrl}
                  download="cover-letter-check-report.txt"
                  data-shipsite-export="cover-letter-check"
                  onClick={() => {
                    const id = attemptRef.current;
                    track("export", id ? { format: "txt", attempt_id: id } : { format: "txt" });
                  }}
                >{t.exportReportLink}</a>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      {quota ? (
        <div className="tool-limit">
          <LimitCard
            offer={ENTRY_OFFER}
            dense
            title={t.limitTitle}
            limit={PLAN_LIMITS}
            freeLabel={t.limitFreeLabel}
            paidLabel={t.limitPaidLabel}
            formatValue={(value) => `${value} ${t.limitUnit}`}
            salesLive={salesGate}
            soonLabel={t.ctaComingSoon}
          />
          <p className="tool-note">{t.limitWorkaround}</p>
        </div>
      ) : null}
      {scoreValue !== null && !quota ? (
        <div className="tool-offer">
          <OfferCard
            moment="result"
            dense
            offer={ENTRY_OFFER}
            title={t.offerResultTitle}
            bullets={[t.offerBulletFullReview, t.offerBulletChecks, t.offerBulletRecheck]}
            salesLive={salesGate}
            soonLabel={t.ctaComingSoon}
          />
        </div>
      ) : null}
    </section>
    </PaywallMoments>
  );
}
