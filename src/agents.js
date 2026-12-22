'use strict';
const fs = require('fs');
const path = require('path');
const { scanRepo } = require('./scanner');

/** Agent 1 — Inspector: deterministic scan, findings with raw evidence. */
function inspector(targetDir) {
  return { agent: 'inspector', at: new Date().toISOString(), findings: scanRepo(targetDir) };
}

/** Agent 2 — Reviewer: re-reads each cited line; a finding only survives if evidence matches. */
function reviewer(targetDir, findings) {
  const verified = [], rejected = [];
  for (const f of findings) {
    let ok = false;
    try {
      const lines = fs.readFileSync(path.join(targetDir, f.file), 'utf8').split(/\r?\n/);
      ok = (lines[f.line - 1] || '').trim().slice(0, 160) === f.evidence;
    } catch { ok = false; }
    (ok ? verified : rejected).push(f);
  }
  return { agent: 'reviewer', at: new Date().toISOString(), verified, rejected };
}

function morningReport({ runId, startedAt, finishedAt, resumed, verified, rejected }) {
  const byType = {};
  for (const f of verified) byType[f.type] = (byType[f.type] || 0) + 1;
  const rows = verified.map(f => `| ${f.type} | ${f.file}:${f.line} | ${f.evidence.replace(/\|/g, '\\|')} |`).join('\n');
  return [
    `# Morning report — Satpam Repo`, ``,
    `- Run ID: \`${runId}\``, `- Started: ${startedAt}`, `- Finished: ${finishedAt}`,
    `- Resumed from checkpoint: ${resumed ? 'yes (inspector step was not repeated)' : 'no'}`,
    `- Verified findings: ${verified.length} (${Object.entries(byType).map(([k, v]) => `${k}=${v}`).join(', ') || 'none'})`,
    `- Rejected by reviewer (evidence did not match): ${rejected.length}`, ``,
    `## Deterministic findings (evidence-checked)`, ``,
    verified.length ? `| Type | Location | Evidence |\n|---|---|---|\n${rows}` : '_Clean. Nothing to fix._', ``,
    `## Suggestions (not evidence — human/model judgement)`, ``,
    verified.length
      ? '- Turn each TODO into a tracked issue or delete it; stale TODOs rot.\n- Replace stray console.log with a logger or remove before release.\n- Fix README commands that package.json does not define, or add the missing scripts.'
      : '- No action needed. Keep the night shift running.', ``,
  ].join('\n');
}
module.exports = { inspector, reviewer, morningReport };
