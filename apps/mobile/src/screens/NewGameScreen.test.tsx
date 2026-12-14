import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import { savedGames } from "../game/savedGames";
import type { ScreenProps } from "../navigation/types";
import { renderInApp } from "../test/render";
import { SAVED_SETUP } from "../test/screens";

import { NewGameScreen } from "./NewGameScreen";

async function renderNewGame() {
  const navigate = jest.fn();
  const props = {
    navigation: { navigate },
    route: { key: "new-game", name: "NewGame" },
  } as unknown as ScreenProps<"NewGame">;
  await renderInApp(<NewGameScreen {...props} />);
  return navigate;
}

describe("NewGameScreen", () => {
  beforeEach(() => {
    savedGames.clear();
    jest.restoreAllMocks();
  });

  it("starts the game at once when nothing is saved", async () => {
    const alert = jest.spyOn(Alert, "alert");
    const navigate = await renderNewGame();
    await fireEvent.press(screen.getByTestId("new-game-start"));
    expect(alert).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(
      "Game",
      expect.objectContaining({ seed: expect.any(Number) }),
    );
  });

  it("asks before replacing a saved game", async () => {
    savedGames.save({ setup: SAVED_SETUP, seed: 5, actions: [] });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const navigate = await renderNewGame();
    await fireEvent.press(screen.getByTestId("new-game-start"));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();

    const buttons: AlertButton[] = alert.mock.calls[0]?.[2] ?? [];
    expect(buttons.map((button) => button.style)).toEqual(["cancel", "destructive"]);
    buttons[1]?.onPress?.();
    expect(navigate).toHaveBeenCalledWith("Game", expect.anything());
  });
});
