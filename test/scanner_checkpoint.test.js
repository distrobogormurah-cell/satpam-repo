const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const { scanRepo } = require('../src/scanner');
const { saveCheckpoint, loadCheckpoint } = require('../src/checkpoint');

test('scanner detects TODO, console.log, and missing npm scripts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scanner-test-'));
  
  // Create package.json
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({
    scripts: {
      test: 'node --test'
    }
  }));

  // Create a JS file with TODO and console.log
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'app.js'), '// TODO: fix this\nconsole.log("hello");\n');

  // Create README referencing missing script 'build' and existing 'test'
  fs.writeFileSync(path.join(tmpDir, 'README.md'), 'Run npm run build or npm test.\n');

  // Create ignored dirs
  fs.mkdirSync(path.join(tmpDir, 'node_modules', 'foo'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'node_modules', 'foo', 'index.js'), 'console.log("ignored");\n');

  const findings = scanRepo(tmpDir);

  assert.strictEqual(findings.some(f => f.type === 'todo_fixme'), true);
  assert.strictEqual(findings.some(f => f.type === 'stray_console_log'), true);
  assert.strictEqual(findings.some(f => f.type === 'missing_npm_script' && f.evidence.includes('build')), true);
  assert.strictEqual(findings.some(f => f.missing_npm_script && f.evidence.includes('test')), false);
  assert.strictEqual(findings.some(f => f.file.includes('node_modules')), false);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('checkpoint saves atomically and loads correctly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'checkpoint-test-'));

  assert.strictEqual(loadCheckpoint(tmpDir), null);

  const data = { status: 'running', count: 42 };
  saveCheckpoint(tmpDir, data);

  const loaded = loadCheckpoint(tmpDir);
  assert.deepStrictEqual(loaded, data);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
