import { performance } from "node:perf_hooks";

import { USAGE, parseSimArgs } from "./args.js";
import { formatReport } from "./format.js";
import { runSimulation } from "./simulation.js";

const parsed = parseSimArgs(process.argv.slice(2));
switch (parsed.kind) {
  case "help":
    console.log(USAGE);
    break;
  case "error":
    console.error(`Error: ${parsed.message}\n\n${USAGE}`);
    process.exitCode = 1;
    break;
  case "run": {
    const started = performance.now();
    const stats = runSimulation(parsed.options);
    console.log(formatReport(parsed.options, stats, performance.now() - started));
    break;
  }
}
