// Runs the two crew steps as Omega governed commands through a durable harness.
// Keyless by design: the deterministic core needs no LLM. If a free provider is
// configured later, the suggestion layer can be added without changing this file's contract.
import { defineHarness } from "@future-agi/omega-sdk";
import { execFileSync } from "node:child_process";

export async function runStepOnOmega({ rootDir, label, scriptArgs }) {
  const harness = await defineHarness({ name: "satpam-repo", rootDir, sandbox: "local" }).start();
  try {
    const result = await harness.runGovernedCommand({
      command: process.execPath, args: scriptArgs, label,
    });
    return { label, receiptStatus: result.receipt.status };
  } finally {
    await harness.stop();
  }
}

// CLI: node src/omega-runner.mjs <label> <rootDir> -- <node args...>
if (import.meta.url === `file://${process.argv[1]}`) {
  const [label, rootDir, ...rest] = process.argv.slice(2);
  const sep = rest.indexOf("--");
  const scriptArgs = sep >= 0 ? rest.slice(sep + 1) : rest;
  const out = await runStepOnOmega({ rootDir, label, scriptArgs });
  console.log(JSON.stringify(out));
  if (out.receiptStatus !== "passed") process.exitCode = 1;
}
