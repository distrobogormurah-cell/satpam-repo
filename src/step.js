'use strict';
// One crew step as a standalone process (so Omega governs a real command, and
// pull-the-plug can kill between steps). Usage:
//   node src/step.js inspector <targetDir> <checkpointFile>
//   node src/step.js reviewer  <targetDir> <checkpointFile> <reportFile>
const fs = require('fs');
const { inspector, reviewer, morningReport } = require('./agents');
const { saveCheckpoint, loadCheckpoint, clearCheckpoint } = require('./checkpoint');

const [step, targetDir, checkpointFile, reportFile, runIdArg, startedArg, resumedArg] = process.argv.slice(2);
if (step === 'inspector') {
  const prev = loadCheckpoint(checkpointFile);
  if (prev && prev.step === 'inspector-done') {
    console.log(JSON.stringify({ step, skipped: 'checkpoint exists', findings: prev.findings.length }));
  } else {
    const r = inspector(targetDir);
    saveCheckpoint(checkpointFile, { step: 'inspector-done', runId: runIdArg || 'manual', startedAt: startedArg || r.at, findings: r.findings });
    console.log(JSON.stringify({ step, findings: r.findings.length }));
  }
} else if (step === 'reviewer') {
  const cp = loadCheckpoint(checkpointFile);
  if (!cp) { console.error('no checkpoint: inspector has not run'); process.exit(2); }
  const r = reviewer(targetDir, cp.findings);
  const md = morningReport({
    runId: cp.runId, startedAt: cp.startedAt, finishedAt: r.at,
    resumed: resumedArg === '1', verified: r.verified, rejected: r.rejected,
  });
  fs.writeFileSync(reportFile, md);
  clearCheckpoint(checkpointFile);
  console.log(JSON.stringify({ step, verified: r.verified.length, rejected: r.rejected.length, report: reportFile }));
} else {
  console.error('unknown step: ' + step); process.exit(2);
}
