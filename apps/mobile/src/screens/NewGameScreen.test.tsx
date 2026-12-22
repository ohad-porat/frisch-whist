import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import type { GameSetup } from "../settings";
import { savedGames } from "../game/savedGames";
import { NAME_BANKS } from "../names/banks";
import type { ScreenProps } from "../navigation/types";
import { renderInApp } from "../test/render";
import { SAVED_GAME } from "../test/screens";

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

  it("keeps the game length choices on one line", async () => {
    await renderNewGame();
    for (const label of ["Target score", "Other"]) {
      expect(screen.getByText(label).props).toMatchObject({
        numberOfLines: 1,
        adjustsFontSizeToFit: true,
      });
    }
  });

  it("asks before replacing a saved game", async () => {
    savedGames.save(SAVED_GAME);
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

  it("names each opponent from the bank, and starts the game with the names as edited", async () => {
    const navigate = await renderNewGame();
    const drawn = [1, 2, 3].map(
      (seat) => screen.getByTestId(`new-game-name-${String(seat)}`).props.value as string,
    );
    expect(new Set(drawn).size).toBe(3);
    for (const name of drawn) {
      expect(NAME_BANKS.en).toContain(name);
    }

    await fireEvent.changeText(screen.getByTestId("new-game-name-2"), "  Dana ");
    await fireEvent.press(screen.getByTestId("new-game-start"));
    const params = navigate.mock.calls[0]?.[1] as { setup: GameSetup } | undefined;
    expect(params?.setup.names).toEqual(["", drawn[0], "Dana", drawn[2]]);
  });

  it("keeps autofill out of the name fields", async () => {
    await renderNewGame();
    const field = screen.getByTestId("new-game-name-1");
    expect(field.props.importantForAutofill).toBe("no");
    expect(field.props.autoComplete).toBe("off");
  });

  it("draws new names on request", async () => {
    await renderNewGame();
    const names = () =>
      [1, 2, 3].map(
        (seat) => screen.getByTestId(`new-game-name-${String(seat)}`).props.value as string,
      );
    const before = names();
    // Several draws: one could repeat a name by chance, not all three every time.
    let changed = false;
    for (let draw = 0; draw < 5 && !changed; draw++) {
      await fireEvent.press(screen.getByTestId("new-game-new-names"));
      changed = names().join() !== before.join();
    }
    expect(changed).toBe(true);
  });
});
