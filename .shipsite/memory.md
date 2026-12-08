# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-06 · Maker chose build: On the deployed origin: (1) the primary check button on / is findable by the launch e2e — it carries data-jtbd-action (e.g. "full-check") or className "primary" — why: QA run run_862953cd-617 blocked on the same three frontend defects my previous build decision targeted, and I verified on the live deployed origin that none of the ordered fixes landed (version ver_042eb7fa-021 unchanged; button still unmar (from run_862953cd-617)
- 2026-12-06 · On /pricing/, the approved contract (prd.md:160) requires all three states rendered in one view: Free, Pro monthly $9/120 checks, Pro annual $90 same benefits, with the twelve-month monthly total beside the annual card a — why: The tester confirmed /pricing/ renders only two cards (Free, one Pro) with $1.95 buried in prose; the page under-renders the pricing contract, it is not a reason to reprice. (from run_862953cd-617)
- 2026-12-06 · On /, every check run must render the promised before/after comparison on a re-check (e.g. "71 → 100, +29") inside .tool-result, never silently replace the score; and a check may never render a score when the letter or t — why: QA run_042eb7fa-021 blocked on all four: e2e press failed 2/2 for the missing marker, re-check replaced 71 with 100 leaving no before/after element (done D01, diff-2), a letter-only check fabricated a perfect 100 while the server returned 400 empty_job (done D (from run_042eb7fa-021-infra-qa)
- 2026-12-06 · The tool's AI semantic check (POST /api/check → Gemini Flash) runs on the owner's LLM_API_KEY, which the owner has not added yet: the API answers 503 llm_not_connected and the page honestly says "AI check is not connecte — why: backend-contract.md missing_key_behavior; $SHIPSITE_SECRET_NAMES carries no LLM_API_KEY. Do not spend turns chasing the 503 console errors or a fallback line in verify_live: the fallback IS what visitors get until the owner adds the key. (from run_042eb7fa-021)

## Open issues
- 2026-12-08 · Production release ver_8143575c-5cd went live on https://letterfit.net but was refused recording because the production Worker answered its workers.dev host with 200. Fixed in worker.mjs with productionHostRedirectFor (w — why: Owner request orq_ryrgi5e1va (bind the site to letterfit.net); QA re-proves it with a browser navigation of the workers.dev URL landing on letterfit.net. (from run_2bd7ba13-403)
- 2026-12-06 · checks/verify-live.mjs's recheck step asserts only that the second score differs from the first ("score-moves"), never that the promised before/after display renders — it passes on exactly the defect it should catch — an — why: The tester (run_862953cd-617) found the check blind to step.s4.before-after; it must assert ≥2 score numbers / a before-after element, and record realInput truthfully. (from run_862953cd-617)

## Lessons
- 2026-12-07 · The check tool's one-screen (1440×900) loop depends on the ≥1100px two-column grid in app/globals.css (#check.tool-card grid, inputs left / .tool-result right, capped textarea heights 200/130px); the result column render — why: Post-launch finding: the stacked layout made the tool loop 955px tall at 1440×900 so the result was below the fold; the grid brings it to 739.9px after a real run. (from run_979bfaa1-953)
- 2026-12-06 · A build-check cross-link requirement ("link page X from page Y in that page's own copy or page file") is only satisfied by an anchor in Y's own content/*.json copy or in Y's page component — putting the link text in a li — why: Run_f2190a6d blocked because the /contact/ → /about/ link lived in lib/ui-strings.ts; moving it into content/contact.json's own copy (and deleting the string) was what made the check pass. (from run_ca0920a5-2b3)
- 2026-12-06 · lib/analytics.ts now adds a top-level environment field ('production'|'development' from process.env.NODE_ENV) to every tracked event — in the window.__shipsiteEvents entry and in the shared JSON body used by both sendBe — why: Shipsite's conversion funnel counts only page_view events carrying environment='production'; verified handleEvent (backend/api.mjs ~line 497) ignores extra fields, and the behavior check (.cache/check-analytics.mjs, run with NODE_ENV=production plus a NODE_ENV (from run_f2190a6d-c69)
- 2026-12-06 · npx serve does not come up on this runner (connection refused); serve a built dist/ with a tiny node:http script under .cache/ instead, then point SHIPSITE_URL at it for checks/verify-live.mjs. — why: verify-live.mjs default SHIPSITE_URL is localhost:8787; the static fallback server was needed to exercise the site's own recheck script before hand-over. (from run_03f11946-2c6)
- 2026-12-06 · record_fix only accepts the checklist's own ids (B1…, A1…); other work items (the pricing contract rendering, checks/verify-live.mjs hardening) are judged by QA on the deployed copy — a record_fix refusal for them is exp — why: Hit twice in run of 2026-12-06 repair; the tool error names the id space. (from run_03f11946-2c6)
- 2026-12-06 · verify_live's measure step parses each measure script's stdout expecting ONE "MEASURE {\"name\":...}" line per measurement (a single line holding an array shows up as "? (OUT OF BOUNDS)" and fails); print each check as i — why: measure-check printed one MEASURE line with an array; verify_live reported measure-check FAILED with "? (OUT OF BOUNDS)" despite all checks ok:true; splitting into per-check lines made it pass. (from run_042eb7fa-021)
