const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('child_process');

test('omega-runner runs inspector and reviewer successfully with fallback receipt', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omega-runner-test-'));
  const stateDir = path.join(tmpDir, 'state');

  // Setup package.json
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({
    scripts: { test: 'node --test' }
  }));

  // Setup src/app.js
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'app.js'), '// TODO: fix bug\n');

  const runnerScript = path.resolve(__dirname, '../src/omega-runner.mjs');

  // Run inspector
  const inspRes = spawnSync('node', [runnerScript, 'inspector', '--target', tmpDir, '--state', stateDir], {
    encoding: 'utf8'
  });
  assert.strictEqual(inspRes.status, 0);
  const inspJson = JSON.parse(inspRes.stdout);
  assert.ok(inspJson.step === 'inspector' || Array.isArray(inspJson.findings) || Array.isArray(inspJson));
  assert.strictEqual(fs.existsSync(path.join(stateDir, 'omega-receipt.json')), true);

  // Run reviewer
  const revRes = spawnSync('node', [runnerScript, 'reviewer', '--target', tmpDir, '--state', stateDir], {
    encoding: 'utf8'
  });
  assert.strictEqual(revRes.status, 0);
  const revJson = JSON.parse(revRes.stdout);
  assert.ok(revJson.verified);
  assert.strictEqual(fs.existsSync(path.join(stateDir, 'morning-report.md')), true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
