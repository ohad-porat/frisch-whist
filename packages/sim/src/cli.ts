import { performance } from "node:perf_hooks";

import { USAGE, parseSimArgs } from "./args.js";
import { formatReport } from "./format.js";
import { runSimulation, simulateOne } from "./simulation.js";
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
    const started = performance.now();
    const stats = runSimulation(parsed.options);
    console.log(formatReport(parsed.options, stats, performance.now() - started));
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
