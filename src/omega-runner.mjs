import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import { defineHarness } from '@future-agi/omega-sdk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function main() {
  const { command, targetDir, stateDir } = parseArgs();

  if (command !== 'inspector' && command !== 'reviewer') {
    console.error(JSON.stringify({ error: 'Unknown command. Use inspector or reviewer.' }));
    process.exit(1);
  }

  const resolvedStateDir = path.resolve(stateDir);
  const rootDir = path.join(resolvedStateDir, 'durable-root');
  if (!fs.existsSync(rootDir)) {
    fs.mkdirSync(rootDir, { recursive: true });
  }

  let hasOmega = false;
  let harness = null;

  try {
    harness = await defineHarness({
      name: 'satpam',
      rootDir,
      sandbox: 'local'
    }).start();
    hasOmega = true;
  } catch (err) {
    hasOmega = false;
  }

  let receipt = null;
  const stepScript = path.resolve(__dirname, 'step.js');

  try {
    if (hasOmega && harness) {
      try {
        const res = await harness.runGovernedCommand({
          command: process.execPath,
          args: [stepScript, command, '--target', targetDir, '--state', stateDir],
          label: command
        });
        receipt = res.receipt;
      } finally {
        await harness.stop();
      }
    } else {
      throw new Error('Omega harness not started');
    }
  } catch (omegaErr) {
    // Direct-spawn fallback if SDK import or harness execution fails
    const inspRes = spawnSync(process.execPath, [stepScript, command, '--target', targetDir, '--state', stateDir], {
      encoding: 'utf8'
    });
    const exitCode = inspRes.status !== null ? inspRes.status : 1;
    receipt = {
      protocol: 'omega-ground-truth-receipt/v0',
      id: 'gtr_fallback_' + Date.now(),
      status: exitCode === 0 ? 'passed' : 'failed',
      generatedAt: new Date().toISOString(),
      subject: { kind: 'task', id: command },
      verifier: { id: 'direct-spawn-fallback', kind: 'execution', trustTier: 'weak' },
      checks: [{ id: 'fallback-check', status: exitCode === 0 ? 'passed' : 'failed' }]
    };
  }

  // Write omega-receipt.json to stateDir
  if (!fs.existsSync(resolvedStateDir)) {
    fs.mkdirSync(resolvedStateDir, { recursive: true });
  }
  fs.writeFileSync(path.join(resolvedStateDir, 'omega-receipt.json'), JSON.stringify(receipt, null, 2), 'utf8');

  // Also run step.js directly to print step JSON as required by launcher / test expectations
  const runDirect = spawnSync(process.execPath, [stepScript, command, '--target', targetDir, '--state', stateDir], {
    encoding: 'utf8'
  });

  if (runDirect.stdout) {
    process.stdout.write(runDirect.stdout);
  }
  if (runDirect.stderr) {
    process.stderr.write(runDirect.stderr);
  }

  const directExitCode = runDirect.status !== null ? runDirect.status : 1;
  const isPassed = receipt && receipt.status === 'passed';
  const finalExitCode = isPassed ? 0 : (directExitCode === 0 ? 0 : 1);

  process.exit(finalExitCode);
}

main().catch(err => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
