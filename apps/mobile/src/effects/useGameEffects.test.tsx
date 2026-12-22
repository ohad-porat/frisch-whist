import type { GameEvent } from "@frisch-whist/engine";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { type ReactElement, useState } from "react";
import { Pressable } from "react-native";

import type { TableSnapshot } from "../game/tableFeed";
import { SettingsScreen } from "../screens/SettingsScreen";
import { renderInApp } from "../test/render";
import { awaits, playUntil, tableSnapshot } from "../test/tableFixture";

import type { HapticName, SoundName } from "./gameEffects";
import { SoundProvider } from "./SoundProvider";
import { useGameEffects } from "./useGameEffects";

const mockPlay = jest.fn<(name: SoundName) => void>();
const mockRelease = jest.fn();
const mockHaptic = jest.fn<(name: HapticName) => void>();
jest.mock("./soundBoard", () => ({
  createSoundBoard: () => ({ play: mockPlay, release: mockRelease }),
}));
jest.mock("./haptics", () => ({
  playHaptic: (name: HapticName) => {
    mockHaptic(name);
  },
}));

const PAUSE_MS = 650;
const TABLE = tableSnapshot(playUntil(awaits("play")));

/** `table` after it has also shown `events`. */
function showing(table: TableSnapshot, ...events: readonly GameEvent[]): TableSnapshot {
  const { count, recent } = table.shown;
  return {
    ...table,
    shown: { count: count + events.length, recent: [...recent, ...events] },
  };
}

function Effects({ steps }: { readonly steps: readonly [TableSnapshot, boolean][] }) {
  const [step, setStep] = useState(0);
  const [table, yourTurn] = steps[step] ?? [TABLE, false];
  useGameEffects(table, yourTurn, PAUSE_MS);
  return (
    <Pressable
      testID="next"
      onPress={() => {
        setStep(step + 1);
      }}
    />
  );
}

function OpenLater({ ui }: { readonly ui: ReactElement }) {
  const [open, setOpen] = useState(false);
  return open ? (
    ui
  ) : (
    <Pressable
      testID="open"
      onPress={() => {
        setOpen(true);
      }}
    />
  );
}

/** In the app the sounds are loaded above the screens. */
const renderEffects = (ui: ReactElement) => renderInApp(<SoundProvider>{ui}</SoundProvider>);

const next = () => fireEvent.press(screen.getByTestId("next"));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useGameEffects", () => {
  it("plays the deal a new game opens with", async () => {
    const opening = showing(TABLE, { type: "dealt", dealer: 0, redeal: false });
    // The table opens from another screen, with the sounds already loaded.
    await renderEffects(<OpenLater ui={<Effects steps={[[opening, false]]} />} />);
    expect(mockPlay).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("open"));
    expect(mockPlay.mock.calls).toEqual([["deal"]]);
  });

  it("is silent for a resumed game's past, then plays each new event once", async () => {
    // The feed counts the past but does not keep it.
    const resumed: TableSnapshot = { ...TABLE, shown: { count: 5, recent: [] } };
    const played = showing(resumed, { type: "cardPlayed", player: 0, card: 4 });
    await renderEffects(
      <Effects
        steps={[
          [resumed, false],
          [played, false],
          [played, true],
        ]}
      />,
    );
    expect(mockPlay).not.toHaveBeenCalled();

    await next();
    expect(mockPlay.mock.calls).toEqual([["card"]]);
    expect(mockHaptic.mock.calls).toEqual([["tap"]]);

    // The human's turn starts: felt, with no sound.
    await next();
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockHaptic).toHaveBeenCalledTimes(2);
  });

  it("plays a won trick when it is collected", async () => {
    const won = showing(TABLE, { type: "trickWon", player: 0, trickNumber: 1 });
    await renderEffects(
      <Effects
        steps={[
          [TABLE, false],
          [won, false],
        ]}
      />,
    );
    jest.useFakeTimers();
    await next();
    expect(mockPlay).not.toHaveBeenCalled();
    await act(() => {
      jest.advanceTimersByTime(PAUSE_MS);
    });
    expect(mockPlay.mock.calls).toEqual([["trick"]]);
    expect(mockHaptic.mock.calls).toEqual([["tap"]]);
  });

  it("follows the settings, also when they change during a game", async () => {
    const played = showing(TABLE, { type: "cardPlayed", player: 0, card: 4 });
    await renderEffects(
      <>
        <Effects
          steps={[
            [TABLE, false],
            [played, false],
          ]}
        />
        <SettingsScreen />
      </>,
    );
    await fireEvent.press(screen.getByTestId("settings-sound-off"));
    await fireEvent.press(screen.getByTestId("settings-haptics-off"));
    expect(mockRelease).toHaveBeenCalledTimes(1);

    await next();
    expect(mockPlay).not.toHaveBeenCalled();
    expect(mockHaptic).not.toHaveBeenCalled();
  });
});
