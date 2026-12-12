import { createGameConfig } from "@frisch-whist/engine";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { createJsThreadRunner } from "../bots/jsThreadRunner";
import { type GameSetup, botDelayMs, useSettings } from "../settings";

import { type GameSession, createGameSession } from "./gameSession";
import { standInAction } from "./standIn";
import { type TableFeed, type TableSnapshot, createTableFeed } from "./tableFeed";

/**
 * Runs one game for the game screen (A-10): starts a `GameSession` from the
 * setup and seed, follows it through a `TableFeed`, and stops the bots when
 * the screen goes away. The pause before bot moves comes from the animation
 * speed when the game starts. Until the auction, frisch and declaration
 * screens exist (A-12 to A-14), a stand-in makes the human's moves in those
 * phases (`standIn.ts`).
 */

export interface GameStart {
  readonly setup: GameSetup;
  readonly seed: number;
  /** Development only: bots take every seat, including the human's. */
  readonly botsOnly?: boolean | undefined;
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
}

const noSubscription = () => () => undefined;

export function useGameSession({ setup, seed, botsOnly = false }: GameStart): GameScreenState {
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
    }).then(
      (session) => {
        if (cancelled) {
          session.dispose();
          return;
        }
        started = { session, feed: createTableFeed(session) };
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
        started.feed.close();
        started.session.dispose();
      }
    };
  }, [config, seed, botsOnly, setup, delayMs]);

  const feed = running !== null && running !== "failed" ? running.feed : null;
  const subscribe = useCallback(
    (listener: () => void) => (feed === null ? noSubscription() : feed.subscribe(listener)),
    [feed],
  );
  const getSnapshot = useCallback(() => feed?.getSnapshot() ?? null, [feed]);
  const table = useSyncExternalStore(subscribe, getSnapshot);
  const session = running !== null && running !== "failed" ? running.session : null;
  useStandIn(session, table, delayMs);

  if (!config.ok || running === "failed") {
    return { kind: "error" };
  }
  if (running === null || table === null) {
    return { kind: "loading" };
  }
  return { kind: "ready", session: running.session, feed: running.feed, table };
}

/**
 * Makes the human's move in a phase that has no screen yet (A-11 to A-14),
 * after the same pause a bot takes, once the table has shown every event.
 */
function useStandIn(
  session: GameSession | null,
  table: TableSnapshot | null,
  delayMs: number,
): void {
  useEffect(() => {
    if (session === null || table === null) {
      return undefined;
    }
    const { game, animation } = table;
    if (game.status !== "playing" || animation !== null || game.pendingEvents.length > 0) {
      return undefined;
    }
    const action = standInAction(game.view, game.legalActions);
    if (action === null) {
      return undefined;
    }
    const timer = setTimeout(() => {
      session.submit(action);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [session, table, delayMs]);
}
