import { performance } from "node:perf_hooks";

import { USAGE, parseSimArgs } from "./args.js";
import { formatCheck, formatReport } from "./format.js";
import { checkSimulation, runSimulation, simulateOne } from "./simulation.js";
import { checkReplay, writeTranscript } from "./transcript.js";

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
    const { options } = parsed;
    const started = performance.now();
    if (parsed.check) {
      const { stats, failures } = checkSimulation(options);
      console.log(formatReport(options, stats, performance.now() - started));
      console.log(`\n${formatCheck(options, failures)}`);
      if (failures.length > 0) {
        process.exitCode = 1;
      }
    } else {
      const stats = runSimulation(options);
      console.log(formatReport(options, stats, performance.now() - started));
    }
    break;
  }
  case "transcript": {
    const game = simulateOne(parsed.setup, parsed.seed);
    console.log(writeTranscript(game, parsed.setup));
    const check = checkReplay(game);
    if (check.ok) {
      console.log(
        `Replay check: OK (${String(check.actions)} actions, ${String(check.events)} events)`,
      );
    } else {
      console.error(`Replay check FAILED: ${check.message}`);
      process.exitCode = 1;
    }
    break;
  }
}
