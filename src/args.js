// Shared CLI parsing for the crew step entry points (step.js and
// omega-runner.mjs): `inspector|reviewer --target <dir> --state <dir>`.
function parseStepArgs(argv) {
  const args = argv.slice(2);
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

module.exports = { parseStepArgs };
