#!/usr/bin/env node

const { runInspector, runReviewer } = require('./agents');
const { parseStepArgs } = require('./args');

function main() {
  const { command, targetDir, stateDir } = parseStepArgs(process.argv);

  if (command === 'inspector') {
    const findings = runInspector(targetDir, stateDir);
    console.log(JSON.stringify({ step: 'inspector', findings }));
  } else if (command === 'reviewer') {
    const result = runReviewer(targetDir, stateDir);
    console.log(JSON.stringify({ step: 'reviewer', ...result }));
  } else {
    console.error(JSON.stringify({ error: 'Unknown command. Use inspector or reviewer.' }));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
