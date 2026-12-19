import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";

import { savedGames } from "../game/savedGames";
import type { ScreenProps } from "../navigation/types";
import { renderInApp } from "../test/render";
import { SAVED_GAME } from "../test/screens";

import { HomeScreen } from "./HomeScreen";

function renderHome(language: "en" | "he" = "en") {
  const navigate = jest.fn();
  const props = {
    navigation: { navigate },
    route: { key: "home", name: "Home" },
  } as unknown as ScreenProps<"Home">;
  return { navigate, rendered: renderInApp(<HomeScreen {...props} />, { language }) };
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

  it("offers to continue a saved game, saying where it stands (A-24)", async () => {
    savedGames.save(SAVED_GAME);
    const { navigate, rendered } = renderHome();
    await rendered;
    expect(screen.getByText(/Round 1 of 3 · Tied for 1st · .*0.* pts/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("home-continue"));
    expect(navigate).toHaveBeenCalledWith("Game", SAVED_GAME.game);
  });

  it("says where a saved game stands in Hebrew", async () => {
    savedGames.save(SAVED_GAME);
    const { rendered } = renderHome("he");
    await rendered;
    expect(screen.getByText(/סיבוב 1 מתוך 3 · תיקו במקום 1/)).toBeTruthy();
  });

  it("puts Rules, Settings and About in one row, and hides the mascot from screen readers", async () => {
    const { navigate, rendered } = renderHome();
    await rendered;
    for (const [id, route] of [
      ["home-rules", "Rules"],
      ["home-settings", "Settings"],
      ["home-about", "About"],
    ] as const) {
      await fireEvent.press(screen.getByTestId(id));
      expect(navigate).toHaveBeenLastCalledWith(route);
    }
    const row = screen.getByTestId("home-rules").parent?.parent;
    expect(row?.props.style).toMatchObject({ flexDirection: "row" });
    expect(screen.getByTestId("home-mascot", { includeHiddenElements: true }).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
    });
  });
});
