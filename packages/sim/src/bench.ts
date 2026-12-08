import { performance } from "node:perf_hooks";

import { BENCH_USAGE, parseBenchArgs } from "./args.js";
import { runBenchmark } from "./benchmark.js";
import { formatBenchmark } from "./format.js";

const parsed = parseBenchArgs(process.argv.slice(2));
switch (parsed.kind) {
  case "help":
    console.log(BENCH_USAGE);
    break;
  case "error":
    console.error(`Error: ${parsed.message}\n\n${BENCH_USAGE}`);
    process.exitCode = 1;
    break;
  case "run": {
    const started = performance.now();
    const results = runBenchmark(parsed.options);
    console.log(formatBenchmark(parsed.options, results, performance.now() - started, parsed.gate));
    if (parsed.gate && results.some((r) => !r.passed)) {
      process.exitCode = 1;
    }
    break;
  }
}
