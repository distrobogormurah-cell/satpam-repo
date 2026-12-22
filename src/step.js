#!/usr/bin/env node

const { runInspector, runReviewer } = require('./agents');

function parseArgs() {
  const args = process.argv.slice(2);
  const command = args[0];
  let targetDir = '.';
  let stateDir = './state';

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--target' && args[i + 1]) {
      targetDir = args[i + 1];
      i++;
    } else if (args[i] === '--state' && args[i + 1]) {
      stateDir = args[i + 1];
      i++;
    }
  }

  return { command, targetDir, stateDir };
}

function main() {
  const { command, targetDir, stateDir } = parseArgs();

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
