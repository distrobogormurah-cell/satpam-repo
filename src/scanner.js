'use strict';
const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', '.omega', 'coverage']);
const TEXT_EXT = /\.(js|mjs|cjs|ts|tsx|jsx|md|json|yml|yaml)$/i;
const MARKERS = [
  { type: 'todo', re: /\b(TODO|FIXME|HACK|XXX)\b[:\s]?(.*)$/ },
  { type: 'console', re: /\bconsole\.(log|debug)\s*\(/ },
];

function walk(dir, base, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), base, out);
    } else if (entry.isFile() && TEXT_EXT.test(entry.name)) {
      out.push(path.relative(base, path.join(dir, entry.name)));
    }
  }
  return out;
}

/** Deterministic scan: every finding carries file + line + raw evidence text. */
function scanRepo(targetDir) {
  const findings = [];
  for (const rel of walk(targetDir, targetDir, [])) {
    const lines = fs.readFileSync(path.join(targetDir, rel), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      for (const m of MARKERS) {
        const hit = line.match(m.re);
        if (hit) findings.push({ type: m.type, file: rel, line: i + 1, evidence: line.trim().slice(0, 160) });
      }
    });
  }
  findings.push(...readmeScriptMismatch(targetDir));
  return findings;
}

/** README documents `npm run X` / `npm X` commands that package.json does not define. */
function readmeScriptMismatch(targetDir) {
  const readme = path.join(targetDir, 'README.md');
  const pkgFile = path.join(targetDir, 'package.json');
  if (!fs.existsSync(readme) || !fs.existsSync(pkgFile)) return [];
  let scripts = {};
  try { scripts = JSON.parse(fs.readFileSync(pkgFile, 'utf8')).scripts || {}; } catch { return []; }
  const out = [];
  const lines = fs.readFileSync(readme, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    const re = /npm\s+(?:run\s+)?([a-z][a-z0-9:_-]*)/gi;
    let m;
    while ((m = re.exec(line)) !== null) {
      const name = m[1].toLowerCase();
      if (['install', 'ci', 'init', 'exec', 'test', 'start'].includes(name) && (name in scripts || name === 'install' || name === 'ci' || name === 'init' || name === 'exec')) continue;
      if (!(name in scripts)) {
        out.push({ type: 'readme-script-missing', file: 'README.md', line: i + 1, evidence: line.trim().slice(0, 160), script: name });
      }
    }
  });
  return out;
}

module.exports = { scanRepo, readmeScriptMismatch };
