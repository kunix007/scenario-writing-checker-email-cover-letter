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
- 2026-12-06 · The tool's AI semantic check (POST /api/check → Gemini Flash) runs on the owner's LLM_API_KEY, which the owner has not added yet: the API answers 503 llm_not_connected and the page honestly says "AI check is not connecte — why: backend-contract.md missing_key_behavior; $SHIPSITE_SECRET_NAMES carries no LLM_API_KEY. Do not spend turns chasing the 503 console errors or a fallback line in verify_live: the fallback IS what visitors get until the owner adds the key. (from run_042eb7fa-021)

## Open issues
_(none yet)_

## Lessons
_(none yet)_
