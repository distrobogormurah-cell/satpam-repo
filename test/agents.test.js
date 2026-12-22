const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const { runInspector, runReviewer, renderReport } = require('../src/agents');
const { loadCheckpoint } = require('../src/checkpoint');

test('agents inspector and reviewer workflow', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-test-'));
  const stateDir = path.join(tmpDir, 'state');

  // Setup package.json
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({
    scripts: { test: 'node --test' }
  }));

  // Setup src/app.js
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'app.js'), '// TODO: check this\nconsole.log("debug");\n');

  // Run Inspector
  const findings = runInspector(tmpDir, stateDir);
  assert.strictEqual(findings.length >= 2, true);

  const cp = loadCheckpoint(stateDir);
  assert.strictEqual(cp.phase, 'inspector-done');

  // Run Reviewer
  const { verified, rejected } = runReviewer(tmpDir, stateDir);
  assert.strictEqual(verified.length, findings.length);
  assert.strictEqual(rejected.length, 0);

  const reportPath = path.join(stateDir, 'morning-report.md');
  assert.strictEqual(fs.existsSync(reportPath), true);
  const reportContent = fs.readFileSync(reportPath, 'utf8');
  assert.strictEqual(reportContent.includes('Verified Findings'), true);

  const cp2 = loadCheckpoint(stateDir);
  assert.strictEqual(cp2.phase, 'reviewer-done');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
