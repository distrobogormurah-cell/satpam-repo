const fs = require('fs');
const path = require('path');
const { scanRepo } = require('./scanner');
const { saveCheckpoint, loadCheckpoint } = require('./checkpoint');

function runInspector(targetDir, stateDir) {
  const findings = scanRepo(targetDir);
  const data = {
    phase: 'inspector-done',
    findings,
    timestamp: new Date().toISOString()
  };
  saveCheckpoint(stateDir, data);
  return findings;
}

function runReviewer(targetDir, stateDir) {
  const checkpoint = loadCheckpoint(stateDir);
  const findings = checkpoint && checkpoint.findings ? checkpoint.findings : [];
  
  const verified = [];
  const rejected = [];

  const resolvedTarget = path.resolve(targetDir);

  for (const finding of findings) {
    // Verify by re-reading the cited file line and checking evidence matches
    const filePath = path.join(resolvedTarget, finding.file);
    let ok = false;
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split(/\r?\n/);
        const lineIdx = finding.line - 1;
        if (lineIdx >= 0 && lineIdx < lines.length) {
          const actualLine = lines[lineIdx].trim();
          const expectedEvidence = (finding.evidence || '').trim();
          if (actualLine === expectedEvidence || actualLine.includes(expectedEvidence) || expectedEvidence.includes(actualLine)) {
            ok = true;
          }
        }
      }
    } catch (err) {
      ok = false;
    }

    if (ok) {
      verified.push(finding);
    } else {
      rejected.push(finding);
    }
  }

  const reportMarkdown = renderReport(verified, rejected);
  
  const resolvedState = path.resolve(stateDir);
  if (!fs.existsSync(resolvedState)) {
    fs.mkdirSync(resolvedState, { recursive: true });
  }
  fs.writeFileSync(path.join(resolvedState, 'morning-report.md'), reportMarkdown, 'utf8');

  // Update checkpoint phase
  const updatedCheckpoint = {
    ...(checkpoint || {}),
    phase: 'reviewer-done',
    verified,
    rejected,
    timestamp: new Date().toISOString()
  };
  saveCheckpoint(stateDir, updatedCheckpoint);

  return { verified, rejected };
}

function renderReport(verified, rejected) {
  let md = '# Morning Report\n\n';
  md += '## Verified Findings (Deterministic)\n\n';
  if (verified.length === 0) {
    md += 'No verified findings.\n\n';
  } else {
    for (const f of verified) {
      md += `- **[${f.type}]** \`${f.file}:${f.line}\`: ${f.message}\n  - Evidence: \`${f.evidence}\`\n`;
    }
    md += '\n';
  }

  md += '## Suggestions / Rejected Findings\n\n';
  if (rejected.length === 0) {
    md += 'No rejected or unverified findings.\n\n';
  } else {
    for (const f of rejected) {
      md += `- **[${f.type}]** \`${f.file}:${f.line}\`: ${f.message}\n  - Evidence: \`${f.evidence}\`\n`;
    }
    md += '\n';
  }

  return md;
}

module.exports = { runInspector, runReviewer, renderReport };
