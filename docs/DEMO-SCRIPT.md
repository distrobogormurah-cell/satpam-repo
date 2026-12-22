# Demo script (<= 3:00) — Night Shift

Rule: show Tirion building, agents running, pull-the-plug, 6-hour log,
morning report. Record only real screens; no staged results.

- 0:00-0:20 Morning report first: "This is what I woke up to" — verified
  findings table + rejected count. One sentence: what the crew does.
- 0:20-1:00 Tirion building: prompt -> files appearing -> tests green.
  Show the provider used (free tier) on screen, no key visible.
- 1:00-1:30 SonarQube Cloud: main branch quality gate PASS, commit SHA
  matching the repo HEAD shown next to it.
- 1:30-2:10 Agents at work: launcher pass, inspector checkpoint file,
  reviewer verifying evidence, report written. Show Omega harness rootDir.
- 2:10-2:45 Pull-the-plug (longest segment): kill after inspector
  checkpoint, restart, log line "resumed":true, report states inspector
  was not repeated.
- 2:45-3:00 Six-hour log: first/last timestamps, run IDs per pass,
  failed passes named honestly, final morning report.

Pre-record checklist: fresh state dir for drill segment; zoom terminal font;
hide API keys/notifications; verify gate is PASS before recording that take.
