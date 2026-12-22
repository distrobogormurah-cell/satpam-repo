'use strict';
// Night-shift launcher: a pass every --interval-ms (default 15 min), each pass
// gets its own run ID and a timestamped JSONL log line. Inspector checkpoints
// to disk; if the process dies before the reviewer, the next pass resumes at
// the reviewer without repeating the inspector (pull-the-plug behaviour).
// Steps run through the Omega harness when --omega is passed (default on if
// @future-agi/omega-sdk is installed); --no-omega runs them as plain processes.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadCheckpoint } = require('./checkpoint');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const targetDir = path.resolve(arg('target', 'sample-service'));
const intervalMs = Number(arg('interval-ms', 15 * 60 * 1000));
const passes = Number(arg('passes', Infinity));
const stateDir = path.resolve(arg('state', '.satpam'));
const logFile = path.resolve(arg('log', path.join(stateDir, 'run-log.jsonl')));
const reportFile = path.resolve(arg('report', path.join(stateDir, 'morning-report.md')));
const checkpointFile = path.join(stateDir, 'checkpoint.json');
const crashAfterInspector = process.argv.includes('--crash-after-inspector');
const useOmega = !process.argv.includes('--no-omega') &&
  fs.existsSync(path.join(__dirname, '..', 'node_modules', '@future-agi', 'omega-sdk'));

fs.mkdirSync(stateDir, { recursive: true });

function log(entry) {
  fs.appendFileSync(logFile, JSON.stringify(entry) + '\n');
  console.log(JSON.stringify(entry));
}
function runStep(step, runId, startedAt, resumed) {
  const stepArgs = [path.join(__dirname, 'step.js'), step, targetDir, checkpointFile, reportFile, runId, startedAt, resumed ? '1' : '0'];
  if (useOmega) {
    const out = execFileSync(process.execPath,
      [path.join(__dirname, 'omega-runner.mjs'), step, path.join(stateDir, 'omega'), '--', ...stepArgs],
      { encoding: 'utf8' });
    return JSON.parse(out.trim().split('\n').pop());
  }
  const out = execFileSync(process.execPath, stepArgs, { encoding: 'utf8' });
  return { label: step, receiptStatus: 'passed', detail: JSON.parse(out.trim().split('\n').pop()) };
}

async function pass(n) {
  const runId = `run-${new Date().toISOString().replace(/[:.]/g, '-')}-${n}`;
  const startedAt = new Date().toISOString();
  const resumed = !!(loadCheckpoint(checkpointFile) || {}).step;
  log({ runId, event: 'pass-start', at: startedAt, targetDir, resumed, omega: useOmega });
  try {
    const a = runStep('inspector', runId, startedAt, resumed);
    log({ runId, event: 'inspector-done', at: new Date().toISOString(), receipt: a.receiptStatus });
    if (crashAfterInspector) {
      log({ runId, event: 'simulated-crash', at: new Date().toISOString(), note: 'pull-the-plug drill: dying after inspector checkpoint' });
      process.exit(137);
    }
    const b = runStep('reviewer', runId, startedAt, resumed);
    log({ runId, event: 'pass-done', at: new Date().toISOString(), receipt: b.receiptStatus, report: reportFile });
  } catch (err) {
    log({ runId, event: 'pass-failed', at: new Date().toISOString(), error: String(err.message || err).slice(0, 300) });
  }
}

(async () => {
  for (let n = 1; n <= passes; n++) {
    await pass(n);
    if (n < passes) await new Promise(r => setTimeout(r, intervalMs));
  }
})();
