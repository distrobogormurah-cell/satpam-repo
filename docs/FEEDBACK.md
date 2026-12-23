# Feedback — Tirion + Omega + SonarQube Cloud (from real use)

## Tirion
- What worked: the final code in this repo was written by Tirion
  (provider: Google Gemini free tier, model gemini-3.5-flash-lite,
  connected 22 Dec 2026) from a written build prompt. Boy (the agent
  assisting Muhammad) only ran `npm install`, supplied the boilerplate
  MIT LICENSE, and verified the result: `npm test` 6/6 green, secret
  scan clean, pull-the-plug drill (crash after inspector, then resume)
  passed.
- What broke / friction: provider setup was the hard part for a
  first-time user. Several free providers were tried before Gemini
  worked; guidance on which free tier actually connects without a
  credit card would have saved hours.
- What's missing: a clearer free-provider path and a visible
  "provider connected" confirmation before the first build prompt.

## Omega
- What worked: the durable harness rootDir and governed commands ran
  locally without an LLM key; the checkpoint/resume pattern fit the
  overnight use case (inspector checkpoint survives a crash, reviewer
  resumes instead of repeating work). Omega receipt is written to
  `sample-service/.satpam/omega-receipt.json` at runtime.
- What broke / friction: our long-lived launcher process died
  silently several times overnight in our hosting environment
  (external process reaping, not an Omega error we could observe);
  we switched to scheduled single passes every 15 minutes and kept
  the gaps visible in the run log instead of hiding them.
- What's missing: a minimal two-agent example that runs without any
  LLM provider, for deterministic crews like this one.

## SonarQube Cloud
- Import from GitHub was straightforward; first analysis of the
  earlier tree: 287 lines, Security A (0 issues), Reliability C
  (1 issue), Maintainability A (0 issues), quality gate
  "Not computed" on that first run.
- Analysis of the final Tirion tree (23 Dec 2026): quality gate
  Failed — Security B from two Low javascript:S4036 issues
  (spawnSync('node', ...) relying on PATH resolution in
  src/launcher.js) and duplicated lines 4.7% over the 3.0% limit;
  Reliability A (0), Maintainability A (0). Boy fixed the launcher
  (process.execPath + shared runStep helper, which also removes the
  duplicated inspector/reviewer blocks), re-verified tests 6/6, and
  pushed for re-analysis; the gate result after that push is what
  the submission reports, pass or fail, as shown on SonarCloud.
