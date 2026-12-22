import AsyncStorage from "@react-native-async-storage/async-storage";
import { beforeEach, describe, expect, it } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable } from "react-native";

import { SettingsScreen } from "../screens/SettingsScreen";
import { renderInApp } from "../test/render";

import { FirstGameTip } from "./FirstGameTip";
import type { TipId } from "./tips";

/** A game that reaches `stages` one after the other, beside the settings. */
function Game({ stages }: { readonly stages: readonly (TipId | null)[] }) {
  const [step, setStep] = useState(0);
  return (
    <>
      <FirstGameTip tip={stages[step] ?? null} />
      <Pressable
        testID="next"
        onPress={() => {
          setStep(step + 1);
        }}
      />
      <SettingsScreen />
    </>
  );
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("FirstGameTip", () => {
  it("shows each stage's tip once, with the skip button only on the first", async () => {
    await renderInApp(<Game stages={["auction", "play", "auction"]} />);
    expect(screen.getByTestId("tip-auction")).toBeTruthy();
    expect(screen.getByTestId("tip-skip")).toBeTruthy();
    await press("tip-close");
    expect(screen.queryByTestId("tip-auction")).toBeNull();

    await press("next");
    expect(screen.getByTestId("tip-play")).toBeTruthy();
    expect(screen.queryByTestId("tip-skip")).toBeNull();
    await press("tip-close");

    await press("next");
    expect(screen.queryByTestId("tip-auction")).toBeNull();
  });

  it("skips every tip, until the settings ask for them again", async () => {
    await renderInApp(<Game stages={["auction", "declaration"]} />);
    await press("tip-skip");
    await press("next");
    expect(screen.queryByTestId("tip-declaration")).toBeNull();

    await press("settings-tips-again");
    expect(screen.getByTestId("tip-declaration")).toBeTruthy();
  });
});
