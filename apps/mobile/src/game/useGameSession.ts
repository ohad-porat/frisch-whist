import { type Action, createGameConfig } from "@frisch-whist/engine";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { createJsThreadRunner } from "../bots/jsThreadRunner";
import { type GameSetup, botDelayMs, useSettings } from "../settings";

import { type GameSession, createGameSession } from "./gameSession";
import { keepSaved } from "./savedGameStore";
import { savedGames } from "./savedGames";
import { type TableFeed, type TableSnapshot, createTableFeed } from "./tableFeed";

/**
 * Runs one game for the game screen (A-10): starts a `GameSession` from the
 * setup and seed, follows it through a `TableFeed`, and stops the bots when
 * the screen goes away. The pause before bot moves comes from the animation
 * speed when the game starts. A game with a human is saved after every move
 * and resumed from `actions` (A-16).
 */

export interface GameStart {
  readonly setup: GameSetup;
  readonly seed: number;
  /** Development only: bots take every seat, including the human's. Never saved. */
  readonly botsOnly?: boolean | undefined;
  /** A saved game's actions, to resume it (A-16). */
  readonly actions?: readonly Action[] | undefined;
}

export type GameScreenState =
  | { readonly kind: "loading" }
  | { readonly kind: "error" }
  | {
      readonly kind: "ready";
      readonly session: GameSession;
      readonly feed: TableFeed;
      readonly table: TableSnapshot;
    };

interface Running {
  readonly session: GameSession;
  readonly feed: TableFeed;
  readonly stopSaving: () => void;
}

const noSubscription = () => () => undefined;

export function useGameSession({
  setup,
  seed,
  botsOnly = false,
  actions,
}: GameStart): GameScreenState {
  const { settings } = useSettings();
  // Read once: changing the speed mid-game takes effect from the next game.
  const [delayMs] = useState(() => botDelayMs(settings.animationSpeed));
  const config = useMemo(() => createGameConfig(setup.config), [setup]);
  const [running, setRunning] = useState<Running | "failed" | null>(null);

  useEffect(() => {
    if (!config.ok) {
      return undefined;
    }
    let cancelled = false;
    let started: Running | null = null;
    createGameSession({
      config: config.config,
      seed,
      humanSeat: botsOnly ? null : setup.humanSeat,
      botLevels: setup.botLevels,
      runner: createJsThreadRunner(),
      botDelayMs: delayMs,
      ...(actions === undefined ? {} : { actions }),
    }).then(
      (session) => {
        if (cancelled) {
          session.dispose();
          return;
        }
        started = {
          session,
          feed: createTableFeed(session),
          stopSaving: botsOnly ? () => undefined : keepSaved(session, setup, savedGames),
        };
        setRunning(started);
      },
      () => {
        if (!cancelled) {
          setRunning("failed");
        }
      },
    );
    return () => {
      cancelled = true;
      if (started !== null) {
        started.stopSaving();
        started.feed.close();
        started.session.dispose();
      }
    };
  }, [config, seed, botsOnly, setup, delayMs, actions]);

  const feed = running !== null && running !== "failed" ? running.feed : null;
  const subscribe = useCallback(
    (listener: () => void) => (feed === null ? noSubscription() : feed.subscribe(listener)),
    [feed],
  );
  const getSnapshot = useCallback(() => feed?.getSnapshot() ?? null, [feed]);
  const table = useSyncExternalStore(subscribe, getSnapshot);

  if (!config.ok || running === "failed") {
    return { kind: "error" };
  }
  if (running === null || table === null) {
    return { kind: "loading" };
  }
  return { kind: "ready", session: running.session, feed: running.feed, table };
}
