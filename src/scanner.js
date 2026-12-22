const fs = require('fs');
const path = require('path');

function scanRepo(targetDir) {
  const findings = [];
  const resolvedTarget = path.resolve(targetDir);

  function walk(currentDir) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch (err) {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const relPath = path.relative(resolvedTarget, fullPath);

      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.satpam' || entry.name === '.git') {
          continue;
        }
        walk(fullPath);
      } else if (entry.isFile()) {
        if (entry.name === 'node_modules' || entry.name === '.satpam' || entry.name === '.git') {
          continue;
        }

        // Check if file is in any skipped directory along the path
        const parts = relPath.split(path.sep);
        if (parts.some(p => p === 'node_modules' || p === '.satpam' || p === '.git')) {
          continue;
        }

        const ext = path.extname(entry.name).toLowerCase();
        
        if (ext === '.js') {
          try {
            const content = fs.readFileSync(fullPath, 'utf8');
            const lines = content.split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              const lineNum = i + 1;

              // Check for TODO / FIXME markers (case-insensitive or exact, let's match TODO/FIXME case-insensitively or as words)
              // Usually TODO or FIXME in comments or code, let's detect TODO or FIXME.
              const todoFixmeMatch = line.match(/\b(TODO|FIXME)\b/i);
              if (todoFixmeMatch) {
                findings.push({
                  type: 'todo_fixme',
                  file: relPath,
                  line: lineNum,
                  evidence: line.trim(),
                  message: `Found ${todoFixmeMatch[1]} marker`
                });
              }

              // Check for stray console.log in .js files
              // console.log(...)
              if (/\bconsole\.log\b/.test(line)) {
                findings.push({
                  type: 'stray_console_log',
                  file: relPath,
                  line: lineNum,
                  evidence: line.trim(),
                  message: 'Found stray console.log'
                });
              }
            }
          } catch (err) {
            // ignore read errors
          }
        }

        // Check README files for npm run commands missing from package.json scripts
        if (/^README(\.md|\.txt)?$/i.test(entry.name)) {
          try {
            const content = fs.readFileSync(fullPath, 'utf8');
            // Look for npm run <script> or npm test etc.
            // e.g., npm run foo, npm test, npm run-script bar
            const npmRunRegex = /npm\s+(?:run\s+([a-zA-Z0-9_:-]+)|test|start)/g;
            let match;
            // Read package.json scripts
            let pkgScripts = {};
            try {
              const pkgJson = JSON.parse(fs.readFileSync(path.join(resolvedTarget, 'package.json'), 'utf8'));
              pkgScripts = pkgJson.scripts || {};
            } catch (e) {}

            const lines = content.split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              const lineNum = i + 1;
              let reg = /npm\s+run\s+([a-zA-Z0-9_:-]+)|npm\s+(test|start)/g;
              let m;
              while ((m = reg.exec(line)) !== null) {
                const scriptName = m[1] || m[2];
                if (scriptName && !pkgScripts[scriptName]) {
                  findings.push({
                    type: 'missing_npm_script',
                    file: relPath,
                    line: lineNum,
                    evidence: line.trim(),
                    message: `README references npm script '${scriptName}' which is missing from package.json scripts`
                  });
                }
              }
            }
          } catch (err) {}
        }
      }
    }
  }

  walk(resolvedTarget);
  return findings;
}

module.exports = { scanRepo };
