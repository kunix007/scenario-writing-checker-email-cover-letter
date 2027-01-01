"use client";

// The letter checker: two pasted documents, one primary action, and the
// result drawn as a manuscript margin report. Every visitor-facing word
// comes from lib/ui-strings.ts (the page passes uiStringsFor(language) as
// `t`); the scoring runs in-browser in lib/check-engine.ts, so the draft and
// the job description never leave the device (tool-spec letter-check:
// execution "client", privacy "in-browser").

import { useEffect, useId, useRef, useState } from "react";
import { runCheck, reportText, type CheckResult } from "@/lib/check-engine";
import { PaywallMoments, OfferCard, LimitCard } from "@/components/Paywall";
import { ENTRY_OFFER, PRO_OFFER } from "@/lib/entry-offer";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

export type CheckToolProps = {
  /** uiStringsFor(language) — every label, state and error reads from it. */
  t: UiStrings;
  /** When false the job description is optional (the email checker's page). */
  requireJob?: boolean;
  /** False while sales are not live: the result-moment offer stays hidden. */
  salesLive?: boolean;
  /** Initial box contents for a variant page (e.g. the career-change page's
   * preloaded example letter and its matching posting). The sample action
   * and the empty "Undo" state are untouched by it. */
  preset?: { draft: string; job: string };
};

/** A real letter of the kind visitors bring, with its target job, for the
 * sample action (P18: a real item, never filler text). */
const SAMPLE_DRAFT = `Dear hiring team,

I am applying for the support specialist role. For three years I have been the first voice customers reach at a software company: last quarter I closed 180 tickets with a 96% satisfaction rating, and I wrote the reply templates the whole team now uses.

I use Zendesk daily, I de-escalate angry calls without passing them on, and I wrote the onboarding guide that cut repeat questions by a third.

I would love to bring that same calm to your customers. Thank you for reading, and I am glad to walk through any ticket of your choosing.

Sincerely,
Marta Ruiz`;

const SAMPLE_JOB = `Support Specialist. We need a support specialist to answer customer tickets by email and phone, solve billing and account problems, and keep our help centre articles current. You will use Zendesk, work with the product team on recurring issues, and own a queue of about 40 tickets a day. We value clear writing, patience with frustrated customers, and a track record of high satisfaction ratings.`;

const OPEN_DRAFT =
  "Dear hiring manager, I want this job. I am a hard worker. Please hire me soon.";
const OPEN_JOB =
  "We need a product designer who has shipped a mobile app, writes clear specs, and works with engineers daily.";

const WORDS_PER_MINUTE = 200;
const WORK_MS = 380;

type Phase = "idle" | "working" | "result" | "error";

type RewritePhase = "idle" | "working" | "done" | "error";
type RewriteRow = { lineNo: number; before: string; after: string; accepted: boolean | null };
type PlanReadout = { tier: string; used: number; limit: number; reset: string };
type LimitInfo = { used: number; limit: number; reset: string };

export default function CheckToolPanel({
  t,
  requireJob = true,
  salesLive = true,
  preset,
}: CheckToolProps) {
  const [draft, setDraft] = useState(preset?.draft ?? OPEN_DRAFT);
  const [job, setJob] = useState(preset?.job ?? OPEN_JOB);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [resultSample, setResultSample] = useState(false);
  const [prevScore, setPrevScore] = useState<number | null>(null);
  const [errorCode, setErrorCode] = useState("");
  const [stale, setStale] = useState(false);
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const [sampleActive, setSampleActive] = useState(false);
  // The tool opens on a filled example so the first click shows a real result;
  // "Undo" returns the visitor to their own words, empty at first.
  const saved = useRef<{ draft: string; job: string } | null>(null);
  const timers = useRef<number[]>([]);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const jobRef = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const [plan, setPlan] = useState<PlanReadout | null>(null);
  const [rewrites, setRewrites] = useState<RewriteRow[] | null>(null);
  const [rewritePhase, setRewritePhase] = useState<RewritePhase>("idle");
  const [rewriteMessage, setRewriteMessage] = useState("");
  const [rewriteCode, setRewriteCode] = useState("");
  const [limitInfo, setLimitInfo] = useState<LimitInfo | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const offerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  // The account readout decides which result-moment offer applies: a signed-in
  // buyer gets the working rewrite control, not the entry card again.
  useEffect(() => {
    let alive = true;
    fetch("/api/pay/plan", { headers: { accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!alive || !data || typeof data.tier !== "string") return;
        setPlan({
          tier: data.tier,
          used: Number(data.rewrite_used) || 0,
          limit: Number(data.rewrite_limit) || 0,
          reset: typeof data.reset === "string" ? data.reset : "",
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const missing: "draft" | "job" | null = !draft.trim() ? "draft" : requireJob && !job.trim() ? "job" : null;
  const ready = missing === null;
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const readSeconds = wordCount ? Math.max(5, Math.round((wordCount / WORDS_PER_MINUTE) * 60)) : 0;

  function onEdit(value: string, set: (v: string) => void) {
    set(value);
    if (result) setStale(true);
    if (sampleActive) setSampleActive(false);
    if (errorCode) setErrorCode("");
  }

  function run(draftOverride?: string, jobOverride?: string, sampleRun = false) {
    const draftText = (draftOverride ?? draft).trim();
    const jobText = (jobOverride ?? job).trim();
    if (!draftText) {
      setErrorCode("empty_draft");
      setStatus("");
      draftRef.current?.focus();
      return;
    }
    if (requireJob && !jobText) {
      setErrorCode("empty_job");
      setStatus("");
      jobRef.current?.focus();
      return;
    }
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setErrorCode("");
    setStatus(t.statusChecking);
    setPhase("working");
    setProgress(15);
    timers.current.push(window.setTimeout(() => setProgress(55), Math.round(WORK_MS / 2)));
    timers.current.push(
      window.setTimeout(() => {
        try {
          const next = runCheck(draftText, jobText);
          setPrevScore(result ? result.score : null);
          setResult(next);
          setResultSample(sampleRun);
          setStale(false);
          setProgress(100);
          setPhase("result");
          setStatus(sampleRun ? t.sampleLoaded : t.statusDone);
        } catch {
          setErrorCode("check_error");
          setProgress(0);
          setPhase("error");
          setStatus("");
        }
      }, WORK_MS),
    );
  }

  function loadSample() {
    if (sampleActive) {
      if (saved.current) {
        setDraft(saved.current.draft);
        setJob(saved.current.job);
      }
      setSampleActive(false);
      setStatus(t.restored);
      return;
    }
    saved.current = { draft, job };
    setDraft(SAMPLE_DRAFT);
    setJob(SAMPLE_JOB);
    setSampleActive(true);
    setErrorCode("");
    // The example runs itself: its report appears as the visible output, so a
    // visitor can verify what the tool produces before typing anything.
    run(SAMPLE_DRAFT, SAMPLE_JOB, true);
  }

  function clearAll() {
    saved.current = null;
    setDraft("");
    setJob("");
    setResult(null);
    setPrevScore(null);
    setStale(false);
    setSampleActive(false);
    setErrorCode("");
    setPhase("idle");
    setProgress(0);
    setStatus(t.cleared);
  }

  async function copyReport() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(reportText(result));
      setCopied(true);
      setStatus(t.copied);
    } catch {
      setCopied(false);
      setStatus(t.copyFailed);
    }
  }

  async function refreshPlan(): Promise<PlanReadout | null> {
    try {
      const response = await fetch("/api/pay/plan", { headers: { accept: "application/json" } });
      if (!response.ok) return null;
      const data = await response.json();
      if (!data || typeof data.tier !== "string") return null;
      const next: PlanReadout = {
        tier: data.tier,
        used: Number(data.rewrite_used) || 0,
        limit: Number(data.rewrite_limit) || 0,
        reset: typeof data.reset === "string" ? data.reset : "",
      };
      setPlan(next);
      return next;
    } catch {
      return null;
    }
  }

  /** The lines the report marked, as draft line numbers for the rewrite pass.
   * Numbering follows the server's split: the draft without carriage returns. */
  function rewriteLineNumbers(): number[] {
    const claims = result
      ? result.findings
          .map((finding) => (finding.line.startsWith("\u201C") ? finding.line.slice(1, -1) : null))
          .filter((claim): claim is string => Boolean(claim))
      : [];
    if (!claims.length) return [];
    const lines = draft.replace(/\r\n/g, "\n").split("\n");
    const picked: number[] = [];
    lines.forEach((text, index) => {
      const trimmed = text.trim().toLowerCase();
      if (!trimmed || picked.length >= 20) return;
      if (claims.some((claim) => trimmed.includes(claim.toLowerCase()))) picked.push(index + 1);
    });
    return picked;
  }

  async function runRewrite() {
    if (rewritePhase === "working") return;
    const lines = rewriteLineNumbers();
    if (!lines.length) {
      setRewriteMessage(t.rewriteNone);
      setRewriteCode("");
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setRewrites(null);
    setLimitInfo(null);
    setRewriteMessage(t.rewriteWorking);
    setRewriteCode("");
    setRewritePhase("working");
    try {
      const response = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ draft, job, lines }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (response.status === 402 || response.status === 401) {
        // The entry card below the result is the paid path; the press points at it.
        setRewritePhase("error");
        setRewriteMessage(t.rewriteUpgrade);
        setRewriteCode("upgrade_required");
        offerRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        return;
      }
      if (response.status === 429) {
        const fresh =
          (await refreshPlan()) ?? {
            tier: String(data?.tier ?? ""),
            used: Number(data?.rewrite_used) || 0,
            limit: Number(data?.rewrite_limit) || 0,
            reset: String(data?.reset ?? ""),
          };
        setRewritePhase("error");
        if (fresh.tier.startsWith("pro")) {
          setLimitInfo(null);
          setRewriteMessage(formatMessage(t.rewriteReset, { used: fresh.used, limit: fresh.limit, reset: fresh.reset }));
          setRewriteCode("allowance_exceeded");
        } else {
          setRewriteMessage("");
          setRewriteCode("");
          setLimitInfo({ used: fresh.used, limit: fresh.limit, reset: fresh.reset });
        }
        return;
      }
      if (response.status === 503 && data?.error === "LLM_API_KEY_not_connected") {
        setRewritePhase("error");
        setRewriteMessage(t.rewriteDisconnected);
        setRewriteCode("llm_key_missing");
        return;
      }
      if (!response.ok || !Array.isArray(data?.rewrites)) {
        setRewritePhase("error");
        setRewriteMessage(t.rewriteFailed);
        setRewriteCode("rewrite_failed");
        return;
      }
      const rows: RewriteRow[] = (data.rewrites as Array<Record<string, unknown>>)
        .map((entry) => ({
          lineNo: Number(entry.line),
          before: String(entry.before ?? entry.original ?? ""),
          after: String(entry.after ?? entry.rewritten ?? ""),
          accepted: null,
        }))
        .filter((row) => Number.isInteger(row.lineNo) && row.lineNo >= 1 && row.before && row.after);
      if (!rows.length) {
        setRewritePhase("error");
        setRewriteMessage(t.rewriteFailed);
        setRewriteCode("rewrite_failed");
        return;
      }
      setRewrites(rows);
      setPlan((current) => (current ? { ...current, used: Number(data.rewrite_used) || current.used } : current));
      setRewritePhase("done");
      setRewriteMessage("");
      setRewriteCode("");
    } catch {
      if (controller.signal.aborted) {
        setRewritePhase("idle");
        setRewriteMessage(t.rewriteCancelled);
        setRewriteCode("");
        void refreshPlan();
        return;
      }
      setRewritePhase("error");
      setRewriteMessage(t.rewriteFailed);
      setRewriteCode("rewrite_failed");
    }
  }

  function cancelRewrite() {
    abortRef.current?.abort();
  }

  /** The chosen lines' rewrites go into the letter; the report goes stale until
   * the visitor re-checks, and the comparison then shows the new score. */
  function applyRewrite(rows: RewriteRow[], current: string): string {
    const lines = current.replace(/\r\n/g, "\n").split("\n");
    for (const row of rows) {
      if (row.lineNo >= 1 && row.lineNo <= lines.length) lines[row.lineNo - 1] = row.after;
    }
    return lines.join("\n");
  }

  function acceptRow(row: RewriteRow) {
    if (rewrites) {
      const accepted = rewrites.filter((item) => item.accepted === true);
      if (!accepted.some((item) => item.lineNo === row.lineNo)) accepted.push(row);
      setDraft(applyRewrite(accepted, draft));
      if (result) setStale(true);
      if (sampleActive) setSampleActive(false);
    }
    setRewrites((current) =>
      current?.map((item) => (item.lineNo === row.lineNo ? { ...item, accepted: true } : item)) ?? null,
    );
  }

  function keepRow(row: RewriteRow) {
    setRewrites((current) =>
      current?.map((item) => (item.lineNo === row.lineNo ? { ...item, accepted: false } : item)) ?? null,
    );
  }

  function acceptAllAndRescan() {
    if (!rewrites) return;
    const accepted = rewrites.filter((item) => item.accepted === true);
    let nextDraft: string | null = null;
    if (accepted.length) {
      nextDraft = applyRewrite(accepted, draft);
      setDraft(nextDraft);
      if (result) setStale(true);
      if (sampleActive) setSampleActive(false);
    }
    setRewrites(null);
    setLimitInfo(null);
    setRewritePhase("idle");
    setRewriteMessage("");
    setRewriteCode("");
    run(nextDraft ?? undefined);
  }

  function discardRewrites() {
    setRewrites(null);
    setLimitInfo(null);
    setRewritePhase("idle");
    setRewriteMessage("");
    setRewriteCode("");
  }

  const paidTier = plan !== null && plan.tier !== "free";
  const rewriteCount = rewriteLineNumbers().length;
  const errorMessage =
    errorCode === "empty_job" ? t.jobRequired : errorCode === "check_error" ? t.resultError : t.draftRequired;
  const downloadHref = result ? `data:text/plain;charset=utf-8,${encodeURIComponent(reportText(result))}` : "#";

  return (
    <PaywallMoments>
      <section
        id="check"
        className="tool-card"
        data-capability="letter-check"
        data-operation="tool-spec"
        data-state={phase}
        data-error={errorCode || undefined}
        aria-busy={phase === "working" || undefined}
      >
        <div className="tool-inputs">
          <label className="tool-field">
            <span className="tool-label">{t.pasteLabel}</span>
            <textarea
              ref={draftRef}
              className="textarea"
              rows={7}
              value={draft}
              data-tool-input="draft"
              placeholder={t.draftPlaceholder}
              aria-describedby={`${hintId}-draft`}
              onChange={(event) => onEdit(event.target.value, setDraft)}
            />
            <span className="tool-hint" id={`${hintId}-draft`}>
              {t.orPasteBelow}
              {wordCount > 0 ? ` (${wordCount} ${t.words})` : ""}
            </span>
          </label>
          <label className="tool-field">
            <span className="tool-label">{t.jobLabel}</span>
            <textarea
              ref={jobRef}
              className="textarea"
              rows={4}
              value={job}
              data-tool-input="job"
              placeholder={t.jobPlaceholder}
              aria-describedby={`${hintId}-job`}
              onChange={(event) => onEdit(event.target.value, setJob)}
            />
            <span className="tool-hint" id={`${hintId}-job`}>{t.jobHint}</span>
          </label>

          <button
            type="button"
            className={`btn btn-primary tool-primary primary${ready ? "" : " btn-not-ready"}`}
            data-tool-run
            data-jtbd-action="full-check"
            aria-disabled={ready ? undefined : "true"}
            onClick={() => run()}
          >
            {!ready ? (missing === "draft" ? t.draftRequired : t.jobRequired) : stale && result ? t.recheck : t.checkFree}
          </button>

          {phase === "working" ? (
            <div
              className="tool-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label={t.progressTitle}
            >
              <div className="tool-progress-bar">
                <span style={{ width: `${progress}%` }} />
              </div>
              <p className="tool-progress-label">{t.progressHint}</p>
            </div>
          ) : null}

          {errorCode ? (
            <p className="tool-error" role="alert" data-error={errorCode}>
              {errorMessage}
            </p>
          ) : null}

          <p className="tool-privacy">{ready ? t.ready : t.emptyHint}</p>

          <div className="tool-links">
            <button type="button" className="link-quiet" data-shipsite-sample onClick={loadSample}>
              {sampleActive ? t.undoSample : t.sample}
            </button>
            <button type="button" className="link-quiet" onClick={clearAll}>
              {t.clear}
            </button>
          </div>

          {status ? (
            <p className="tool-status" role="status">
              {status}
            </p>
          ) : null}
        </div>

        {result && phase !== "working" ? (
          <div className="tool-result" data-tool-output role="region" aria-live="polite" aria-label={t.resultRegion}>
            {resultSample ? (
              <p className="tool-sample-tag">{t.sampleOutput}</p>
            ) : null}
            {stale ? (
              <p className="tool-stale" role="status">
                {t.resultStale}
              </p>
            ) : null}
            <div className="manuscript">
              <div className="manuscript-margin">
                <p className="report-kicker">{t.reportTitle}</p>
                <p className="report-score" data-tool-score>
                  {result.score}
                  <span className="report-outof"> {t.scoreOutOf}</span>
                </p>
                {prevScore !== null ? (
                  <p className="tool-score-comparison">
                    {t.before} <s>{prevScore}</s> → <strong>{result.score}</strong>
                    <span className="report-delta">
                      , {result.score - prevScore >= 0 ? "+" : ""}
                      {result.score - prevScore}
                    </span>
                  </p>
                ) : null}
                <ul className="report-tally">
                  {result.marks.map((mark) => (
                    <li key={mark.name} data-pass={mark.score >= mark.max || undefined}>
                      <span className="tally-name">{mark.name}</span>
                      <span className="tally-score">
                        {mark.score}/{mark.max}
                      </span>
                      <span className="tally-stroke" aria-hidden="true">
                        <span style={{ width: `${Math.round((mark.score / mark.max) * 100)}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="report-readstats">
                  <span>
                    {wordCount} {t.words}
                  </span>
                  <span>
                    {t.readTime} {readSeconds} {t.sec}
                  </span>
                </p>
              </div>

              <div className="manuscript-body">
                <p className="report-summary">{result.summary}</p>
                <table className="report-table">
                  <caption className="report-caption">{t.reportIntro}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.markHeading}</th>
                      <th scope="col">{t.scoreHeading}</th>
                      <th scope="col">{t.evidence}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.marks.map((mark) => {
                      const verdict =
                        mark.score >= mark.max ? t.severityPass : mark.score >= 10 ? t.severityWarn : t.severityCritical;
                      return (
                        <tr key={mark.name}>
                          <th scope="row">{mark.name}</th>
                          <td>
                            <span className="mark-score">
                              {mark.score}/{mark.max}
                            </span>
                            <span className="mark-verdict">{verdict}</span>
                            {mark.fix ? <span className="report-fix">{mark.fix}</span> : null}
                          </td>
                          <td>{mark.note}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="report-keywords">
                  <h3>{t.keywordMatch}</h3>
                  {result.keywords.matched.length || result.keywords.missing.length ? (
                    <>
                      <p>
                        <strong>{t.matched}: </strong>
                        {result.keywords.matched.length
                          ? result.keywords.matched.map((term) => (
                              <span className="chip" key={term}>
                                {term}
                              </span>
                            ))
                          : t.keywordEmpty}
                      </p>
                      <p>
                        <strong>{t.missing}: </strong>
                        {result.keywords.missing.length
                          ? result.keywords.missing.map((term) => (
                              <span className="chip chip-missing" key={term}>
                                {term}
                              </span>
                            ))
                          : t.keywordAll}
                      </p>
                    </>
                  ) : (
                    <p>{t.noKeywords}</p>
                  )}
                </div>

                {result.findings.length ? (
                  <div className="report-findings">
                    <h3>{t.findingsTitle}</h3>
                    <ul>
                      {result.findings.map((finding, index) => (
                        <li key={index}>
                          <q>{finding.line}</q> <span className="finding-note">{finding.note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <p className="report-note">{t.scoreNote}</p>
                <div className="report-actions">
                  <a className="btn btn-outline" download="letter-report.txt" href={downloadHref}>
                    {t.downloadReport}
                  </a>
                  <button type="button" className="btn btn-outline" onClick={copyReport}>
                    {copied ? t.copied : t.download}
                  </button>
                </div>
              </div>
            </div>

            {salesLive ? (
              <OfferCard
                moment="result"
                offer={ENTRY_OFFER}
                salesLive
                title={t.offerTitle}
                bullets={[t.offerRewriteFirst, t.offerRewriteSecond, t.offerRewriteThird]}
                workaround={t.offerWorkaround}
              />
            ) : null}
          </div>
        ) : null}
      </section>
    </PaywallMoments>
  );
}
