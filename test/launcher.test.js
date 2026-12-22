const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('child_process');

test('launcher runs passes, logs jsonl, writes report, and supports resumption / crash-after-inspector', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'launcher-test-'));
  const targetDir = path.join(tmpDir, 'sample-service');
  fs.mkdirSync(path.join(targetDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ scripts: { test: 'node --test' } }));
  fs.writeFileSync(path.join(targetDir, 'src', 'index.js'), '// TODO: fix later\n');

  const launcherScript = path.resolve(__dirname, '../src/launcher.js');

  // Run 1 pass
  const res = spawnSync('node', [launcherScript, '--target', targetDir, '--passes', '1'], {
    encoding: 'utf8'
  });
  assert.strictEqual(res.status, 0);

  const satpamDir = path.join(targetDir, '.satpam');
  assert.strictEqual(fs.existsSync(path.join(satpamDir, 'run-log.jsonl')), true);
  assert.strictEqual(fs.existsSync(path.join(satpamDir, 'morning-report.md')), true);
  assert.strictEqual(fs.existsSync(path.join(satpamDir, 'checkpoint.json')), true);

  const logContent = fs.readFileSync(path.join(satpamDir, 'run-log.jsonl'), 'utf8');
  assert.strictEqual(logContent.includes('pass_start'), true);
  assert.strictEqual(logContent.includes('pass_end'), true);

  // Test resumption: set checkpoint phase to inspector-done
  const cpData = { phase: 'inspector-done', findings: [{ type: 'todo_fixme', file: 'src/index.js', line: 1, message: 'Found TODO marker', evidence: '// TODO: fix later' }] };
  fs.writeFileSync(path.join(satpamDir, 'checkpoint.json'), JSON.stringify(cpData));

  const res2 = spawnSync('node', [launcherScript, '--target', targetDir, '--passes', '1'], {
    encoding: 'utf8'
  });
  assert.strictEqual(res2.status, 0);

  const reportContent = fs.readFileSync(path.join(satpamDir, 'morning-report.md'), 'utf8');
  assert.strictEqual(reportContent.includes('Inspector step was skipped'), true);

  // Test --crash-after-inspector
  const crashRes = spawnSync('node', [launcherScript, '--target', targetDir, '--passes', '1', '--crash-after-inspector'], {
    encoding: 'utf8'
  });
  assert.strictEqual(crashRes.status, 1);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
