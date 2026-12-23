const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadCheckpoint } = require('./checkpoint');

function parseArgs() {
  const args = process.argv.slice(2);
  let targetDir = 'sample-service';
  let passes = Infinity;
  let intervalMs = 900000;
  let crashAfterInspector = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--target' && args[i + 1]) {
      targetDir = args[i + 1];
      i++;
    } else if (args[i] === '--passes' && args[i + 1]) {
      passes = Number(args[i + 1]);
      i++;
    } else if (args[i] === '--interval-ms' && args[i + 1]) {
      intervalMs = Number(args[i + 1]);
      i++;
    } else if (args[i] === '--crash-after-inspector') {
      crashAfterInspector = true;
    }
  }

  return { targetDir, passes, intervalMs, crashAfterInspector };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Run one crew step with the current Node binary (absolute path via
// process.execPath, so execution never relies on PATH resolution) and
// log a step_error event when the step exits non-zero.
function runStep(stepName, runnerScript, resolvedTarget, stateDir, runLogPath, runId) {
  const result = spawnSync(process.execPath, [runnerScript, stepName, '--target', resolvedTarget, '--state', stateDir], {
    encoding: 'utf8'
  });
  const exitCode = result.status !== null ? result.status : 0;
  if (exitCode !== 0) {
    const errEvent = {
      runId,
      timestamp: new Date().toISOString(),
      event: stepName + '_error',
      exitCode,
      stderr: result.stderr
    };
    fs.appendFileSync(runLogPath, JSON.stringify(errEvent) + '\n', 'utf8');
  }
  return exitCode;
}

async function main() {
  const { targetDir, passes, intervalMs, crashAfterInspector } = parseArgs();

  const resolvedTarget = path.resolve(targetDir);
  const stateDir = path.join(resolvedTarget, '.satpam');
  if (!fs.existsSync(stateDir)) {
    fs.mkdirSync(stateDir, { recursive: true });
  }

  const runLogPath = path.join(stateDir, 'run-log.jsonl');
  const morningReportPath = path.join(stateDir, 'morning-report.md');
  const runnerScript = path.resolve(__dirname, 'omega-runner.mjs');

  let passCount = 0;

  while (passCount < passes) {
    const runId = 'run_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    const passStartTime = new Date().toISOString();
    
    let inspectorSkipped = false;
    let inspectorExitCode = 0;
    let reviewerExitCode = 0;

    // Check existing checkpoint for inspector-done
    const existingCheckpoint = loadCheckpoint(stateDir);
    if (existingCheckpoint && existingCheckpoint.phase === 'inspector-done') {
      inspectorSkipped = true;
    }

    // Event start
    const startEvent = {
      runId,
      pass: passCount + 1,
      timestamp: passStartTime,
      event: 'pass_start',
      resumed: inspectorSkipped
    };
    fs.appendFileSync(runLogPath, JSON.stringify(startEvent) + '\n', 'utf8');

    // 1. Inspector step
    if (!inspectorSkipped) {
      inspectorExitCode = runStep('inspector', runnerScript, resolvedTarget, stateDir, runLogPath, runId);
    } else {
      // Log resumed note in event
      const resumeEvent = {
        runId,
        pass: passCount + 1,
        timestamp: new Date().toISOString(),
        event: 'inspector_skipped_resumed'
      };
      fs.appendFileSync(runLogPath, JSON.stringify(resumeEvent) + '\n', 'utf8');
    }

    // Check if --crash-after-inspector is requested
    if (crashAfterInspector) {
      const crashEvent = {
        runId,
        pass: passCount + 1,
        timestamp: new Date().toISOString(),
        event: 'crash_after_inspector'
      };
      fs.appendFileSync(runLogPath, JSON.stringify(crashEvent) + '\n', 'utf8');
      console.error(JSON.stringify({ error: 'Crashing after inspector as requested.' }));
      process.exit(1);
    }

    // 2. Reviewer step
    reviewerExitCode = runStep('reviewer', runnerScript, resolvedTarget, stateDir, runLogPath, runId);

    // If inspector was skipped, prepend or note in morning-report.md that inspector was not repeated
    if (inspectorSkipped && fs.existsSync(morningReportPath)) {
      let reportContent = fs.readFileSync(morningReportPath, 'utf8');
      const notice = '> *Note: Inspector step was skipped/resumed from existing checkpoint (not repeated).* \n\n';
      if (!reportContent.includes('Inspector step was skipped')) {
        reportContent = notice + reportContent;
        fs.writeFileSync(morningReportPath, reportContent, 'utf8');
      }
    }

    const passEndTime = new Date().toISOString();
    const endEvent = {
      runId,
      pass: passCount + 1,
      timestamp: passEndTime,
      event: 'pass_end',
      resumed: inspectorSkipped,
      inspectorExitCode,
      reviewerExitCode
    };
    fs.appendFileSync(runLogPath, JSON.stringify(endEvent) + '\n', 'utf8');

    passCount++;

    if (passCount < passes) {
      await sleep(intervalMs);
    }
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error(JSON.stringify({ error: err.message }));
    process.exit(1);
  });
}

module.exports = { parseArgs };
