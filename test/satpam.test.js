'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { scanRepo } = require('../src/scanner');
const { inspector, reviewer } = require('../src/agents');
const { saveCheckpoint, loadCheckpoint } = require('../src/checkpoint');

function fixture(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'satpam-'));
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, name)), { recursive: true });
    fs.writeFileSync(path.join(d, name), body);
  }
  return d;
}

test('scanner finds TODO/FIXME/console with line evidence', () => {
  const d = fixture({ 'a.js': 'const x = 1;\n// TODO fix this\nconsole.log(x);\n' });
  const f = scanRepo(d);
  assert.equal(f.length, 2);
  assert.equal(f.find(x => x.type === 'todo').line, 2);
  assert.equal(f.find(x => x.type === 'console').line, 3);
});

test('scanner flags README npm command missing from package.json', () => {
  const d = fixture({
    'README.md': 'Run `npm start`, ship with `npm run deploy`.\n',
    'package.json': JSON.stringify({ scripts: { start: 'node a.js' } }),
  });
  const f = scanRepo(d).filter(x => x.type === 'readme-script-missing');
  assert.equal(f.length, 1);
  assert.equal(f[0].script, 'deploy');
});

test('clean repo yields zero findings', () => {
  const d = fixture({ 'a.js': 'module.exports = 1;\n', 'README.md': 'Hi.\n', 'package.json': '{"scripts":{}}' });
  assert.equal(scanRepo(d).length, 0);
});

test('reviewer rejects findings whose evidence no longer matches', () => {
  const d = fixture({ 'a.js': '// TODO real\n' });
  const { findings } = inspector(d);
  assert.equal(reviewer(d, findings).verified.length, 1);
  fs.writeFileSync(path.join(d, 'a.js'), '// all fixed\n');
  const r = reviewer(d, findings);
  assert.equal(r.verified.length, 0);
  assert.equal(r.rejected.length, 1);
});

test('checkpoint round-trips atomically', () => {
  const d = fixture({});
  const file = path.join(d, 'state', 'checkpoint.json');
  saveCheckpoint(file, { step: 'inspector-done', findings: [1, 2] });
  assert.deepEqual(loadCheckpoint(file).findings, [1, 2]);
  assert.equal(fs.existsSync(file + '.tmp'), false);
});

test('pull-the-plug: crash after inspector, next pass resumes at reviewer', () => {
  const target = fixture({ 'a.js': '// TODO later\nconsole.log(1);\n' });
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'satpam-state-'));
  const launcher = path.join(__dirname, '..', 'src', 'launcher.js');
  const args = ['--target', target, '--state', state, '--passes', '1', '--no-omega'];
  assert.throws(() => execFileSync(process.execPath, [launcher, ...args, '--crash-after-inspector'], { encoding: 'utf8' }));
  assert.equal(loadCheckpoint(path.join(state, 'checkpoint.json')).step, 'inspector-done');
  execFileSync(process.execPath, [launcher, ...args], { encoding: 'utf8' });
  const log = fs.readFileSync(path.join(state, 'run-log.jsonl'), 'utf8');
  assert.match(log, /"resumed":true/);
  const report = fs.readFileSync(path.join(state, 'morning-report.md'), 'utf8');
  assert.match(report, /Resumed from checkpoint: yes/);
  assert.match(report, /Verified findings: 2/);
});
