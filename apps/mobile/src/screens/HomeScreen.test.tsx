import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";

import { savedGames } from "../game/savedGames";
import type { ScreenProps } from "../navigation/types";
import { renderInApp } from "../test/render";
import { SAVED_SETUP } from "../test/screens";

import { HomeScreen } from "./HomeScreen";

function renderHome() {
  const navigate = jest.fn();
  const props = {
    navigation: { navigate },
    route: { key: "home", name: "Home" },
  } as unknown as ScreenProps<"Home">;
  return { navigate, rendered: renderInApp(<HomeScreen {...props} />) };
}

describe("HomeScreen", () => {
  beforeEach(() => {
    savedGames.clear();
  });

  it("starts with a new game when nothing is saved", async () => {
    const { navigate, rendered } = renderHome();
    await rendered;
    expect(screen.queryByTestId("home-continue")).toBeNull();
    // Menu text grows with the device's text size, without a cap (A-18).
    expect(screen.getByText("New game").props.maxFontSizeMultiplier).toBeUndefined();
    await fireEvent.press(screen.getByTestId("home-new-game"));
    expect(navigate).toHaveBeenCalledWith("NewGame");
  });

  it("offers to continue a saved game", async () => {
    const saved = { setup: SAVED_SETUP, seed: 5, actions: [] };
    savedGames.save(saved);
    const { navigate, rendered } = renderHome();
    await rendered;
    await fireEvent.press(screen.getByTestId("home-continue"));
    expect(navigate).toHaveBeenCalledWith("Game", saved);
  });
});
