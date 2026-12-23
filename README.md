# Satpam Inspector & Reviewer

An honest, deterministic core tool built with Tirion on the free Gemini tier, requiring no LLM key.

## Installation & Setup

```bash
npm install
```

## Running Tests

```bash
npm test
```

## Launcher Usage

```bash
node src/launcher.js --passes 1
```

## Pull-the-Plug Drill

To test state recovery and durability under crashes:
1. Run the launcher.
2. Simulate a crash after the inspector step.
3. Resume with `node src/launcher.js --passes 1`.
4. Verify resume logs in `sample-service/.satpam/run-log.jsonl`.

## How this was built (honest note)

The code in `src/` and `test/` was written by **Tirion** on the free
Google Gemini tier (gemini-3.5-flash-lite) from a written prompt.
Boy, the agent assisting the author, ran `npm install`, supplied the
MIT LICENSE boilerplate, and verified: tests 6/6, secret scan clean,
pull-the-plug drill passed. After SonarQube Cloud flagged two
PATH-resolution security issues (javascript:S4036) in the launcher,
Boy refactored that one file to spawn steps via `process.execPath`
through a shared helper and re-verified tests 6/6. See
`docs/FEEDBACK.md`.

## What the crew does

Every pass, an **inspector** agent scans the target service
deterministically (TODO/FIXME markers, stray console.log, README
references to missing npm scripts) and writes a checkpoint; a
**reviewer** agent verifies each finding against the actual file
evidence and writes the morning report. Findings that cannot be
verified are rejected, not reported. State lives in
`<target>/.satpam/` (checkpoint, run log, morning report, Omega
receipt), so a crash mid-pass resumes instead of repeating work.
