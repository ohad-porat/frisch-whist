import { useEffect, useState } from "react";
import { Animated, Button, Easing, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  type PayloadSizes,
  type RunnerReport,
  measureIdleStall,
  measureRunner,
  payloadSizes,
} from "../bots/benchmark";
import type { BotRunner } from "../bots/botRunner";
import { DEFAULT_SLICE_MS, createJsThreadRunner } from "../bots/jsThreadRunner";
import { createSituation } from "../bots/workload";

// Developer tool for A-02: measures where bots should run. English only and
// not part of the player-facing app, so it skips the translation files.

const BUDGET_MS = 1000;
const SITUATION_SEED = 7;

// The worker-runtime runner and the setImmediate variant compared in A-02
// live on the spike/A-02-bot-worker branch (see docs/ARCHITECTURE.md).

interface RunnerOption {
  readonly label: string;
  readonly create: () => BotRunner;
}

const RUNNERS: readonly RunnerOption[] = [
  { label: "JS thread, no slicing", create: () => createJsThreadRunner(Number.POSITIVE_INFINITY) },
  { label: "JS thread, 8 ms slices", create: () => createJsThreadRunner(8) },
  {
    label: `JS thread, ${String(DEFAULT_SLICE_MS)} ms slices (default)`,
    create: () => createJsThreadRunner(),
  },
];

/** Spins on the UI thread (native driver): keeps turning even while the JS thread is busy. */
function NativeSpinner() {
  const [rotation] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 1000,
        easing: (t) => Easing.linear(t),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [rotation]);
  const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return <Animated.View style={[styles.spinner, { transform: [{ rotate }] }]} />;
}

/** Counts on the JS thread: freezes whenever the JS thread is blocked. */
function JsTicker() {
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setTicks((value) => value + 1);
    }, 50);
    return () => {
      clearInterval(id);
    };
  }, []);
  return <Text style={styles.mono}>JS ticks: {ticks}</Text>;
}

function formatMs(value: number): string {
  return `${value.toFixed(1)} ms`;
}

export function BotBenchScreen() {
  const [running, setRunning] = useState(false);
  const [sizes, setSizes] = useState<PayloadSizes | null>(null);
  const [reports, setReports] = useState<readonly RunnerReport[]>([]);
  const [idleStallMs, setIdleStallMs] = useState<number | null>(null);

  const run = async () => {
    setRunning(true);
    setReports([]);
    const situation = createSituation(SITUATION_SEED);
    setSizes(payloadSizes(situation));
    const idle = await measureIdleStall(BUDGET_MS);
    setIdleStallMs(idle);
    console.log(`[bench] mode=${__DEV__ ? "dev" : "prod"} idleStallMs=${idle.toFixed(1)}`);
    for (const option of RUNNERS) {
      const runner = option.create();
      try {
        const report = await measureRunner(option.label, runner, situation, BUDGET_MS);
        setReports((previous) => [...previous, report]);
        console.log(`[bench] ${JSON.stringify(report)}`);
      } finally {
        runner.dispose();
      }
    }
    setRunning(false);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.row}>
        <NativeSpinner />
        <JsTicker />
      </View>
      <Button
        title={running ? "Running…" : `Run (search budget ${String(BUDGET_MS)} ms)`}
        disabled={running}
        onPress={() => {
          void run();
        }}
      />
      {sizes !== null && (
        <Text style={styles.mono}>
          Decision payload: {sizes.decisionChars} chars; events: {sizes.eventCount} (
          {sizes.eventsChars} chars)
        </Text>
      )}
      {idleStallMs !== null && (
        <Text style={styles.mono}>Idle JS timer gap (baseline): {formatMs(idleStallMs)}</Text>
      )}
      {reports.map((report) => (
        <View key={report.label} style={styles.report} testID="bench-report">
          <Text style={styles.reportTitle}>{report.label}</Text>
          <Text style={styles.mono}>observe all events: {formatMs(report.observeMs)}</Text>
          <Text style={styles.mono}>choose (median): {formatMs(report.chooseMedianMs)}</Text>
          <Text style={styles.mono}>
            playouts in {report.budgetMs} ms: {report.playouts}
          </Text>
          <Text style={styles.mono}>overshoot: {formatMs(report.overshootMs)}</Text>
          <Text style={styles.mono}>max JS stall: {formatMs(report.maxJsStallMs)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // A developer tool: always light, with default text colors, whatever the theme.
  screen: {
    backgroundColor: "#ffffff",
  },
  container: {
    padding: 16,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  spinner: {
    width: 32,
    height: 32,
    borderWidth: 4,
    borderColor: "#888",
    borderTopColor: "#1e6fd9",
    borderRadius: 16,
  },
  mono: {
    fontVariant: ["tabular-nums"],
  },
  report: {
    gap: 2,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#ccc",
  },
  reportTitle: {
    fontWeight: "bold",
  },
});
