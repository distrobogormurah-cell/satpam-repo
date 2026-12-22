# Satpam Repo — a night-shift crew for repo chores

Two agents work while you sleep. **Inspector** scans a repo for the chores that
keep coming back — `TODO`/`FIXME` markers, stray `console.log`, and README
commands (`npm run deploy`) that `package.json` does not actually define — and
checkpoints every finding with file, line, and raw evidence. **Reviewer**
re-reads each cited line and only lets findings whose evidence still matches
into the **morning report**, which separates deterministic, evidence-checked
findings from suggestions.

Steps run as governed commands through the [Omega](https://docs.futureagi.com/docs/omega/)
harness (`@future-agi/omega-sdk`, durable `rootDir`), so progress survives a
crash: kill the process after the inspector checkpoint and the next pass
resumes at the reviewer without repeating the scan.

## Run it

Requires Node.js >= 22.18.

```sh
npm install
npm test                                   # 6 tests, incl. pull-the-plug drill
node src/launcher.js --passes 1            # one pass over sample-service/
node src/launcher.js --target /path/to/repo --interval-ms 900000
```

Each pass gets its own run ID and appends timestamped events to
`.satpam/run-log.jsonl`; the report lands in `.satpam/morning-report.md`.
For an unattended shift, run the launcher with the default 15-minute interval
and leave it alone — empty passes still log a timestamp and a result.

## Pull the plug

```sh
node src/launcher.js --passes 1 --crash-after-inspector   # dies after checkpoint
node src/launcher.js --passes 1                            # resumes at reviewer
```

The second pass logs `"resumed":true` and the report says the inspector step
was not repeated.

## Layout

- `src/scanner.js` — deterministic scan (markers, console, README↔scripts)
- `src/agents.js` — inspector, reviewer, morning-report renderer
- `src/checkpoint.js` — atomic checkpoint save/load (tmp + rename)
- `src/step.js` — one crew step as a standalone process
- `src/omega-runner.mjs` — runs a step through the Omega harness
- `src/launcher.js` — interval launcher, run IDs, JSONL log, resume
- `sample-service/` — demo target with planted findings

## Honest scope

The core is deterministic and needs no LLM key, so the shift never dies on a
rate limit at 3 AM. An LLM suggestion layer can be added on top of the
verified findings; it must never invent findings the reviewer did not pass.

MIT licensed.
