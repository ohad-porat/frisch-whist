import {
  type Card,
  type GameEvent,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
} from "@frisch-whist/engine";
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { type ComponentProps, useState } from "react";
import {
  Dimensions,
  type StyleProp,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";

import { handOrder } from "../game/table";
import type { TableSnapshot } from "../game/tableFeed";
import { tableSizes } from "../game/tableSizes";
import { cardName } from "../i18n/engineText";
import type { LanguageCode } from "../i18n/registry";
import { createTranslator } from "../i18n/translate";
import type { PlayerNames } from "../names/names";
import { renderInApp } from "../test/render";
import { awaits, passFirst, playUntil, tableSnapshot } from "../test/tableFixture";
import { TABLE_MAX_FONT_SCALE } from "../theme/FontScale";
import { MIN_TOUCH_SIZE, SPACING } from "../theme/tokens";

import { TableView } from "./TableView";

function callbacks() {
  return {
    onPlay: jest.fn<(card: Card) => void>(),
    onBid: jest.fn(),
    onPass: jest.fn(),
    onFrisch: jest.fn<(cards: readonly Card[]) => void>(),
    onDeclare: jest.fn<(tricks: number) => void>(),
    onAnimationDone: jest.fn<(id: number) => void>(),
    onNewGame: jest.fn(),
    onHome: jest.fn(),
  };
}

type TableProps = Omit<
  ComponentProps<typeof TableView>,
  "scoreboardOpen" | "onScoreboardOpenChange"
>;

/** The table with the scoreboard state the game screen keeps for it. */
function TableWithScoreboard(props: TableProps) {
  const [open, setOpen] = useState(false);
  return <TableView {...props} scoreboardOpen={open} onScoreboardOpenChange={setOpen} />;
}

async function renderTable(
  table: TableSnapshot,
  language: LanguageCode = "en",
  names?: PlayerNames,
) {
  const handlers = callbacks();
  await renderInApp(
    <TableWithScoreboard table={table} {...handlers} {...(names === undefined ? {} : { names })} />,
    { language },
  );
  return handlers;
}

/** Taps the hand where `card` shows, as a finger would. */
async function tapCard(table: TableSnapshot, card: Card): Promise<void> {
  const hand = handOrder(table.game.view.hand);
  const sizes = tableSizes(Dimensions.get("window").width - 2 * SPACING.md);
  const x = hand.indexOf(card) * sizes.handStep + 1;
  await act(() => {
    fireGestureHandler(getByGestureTestId("hand-tap"), [
      { state: State.BEGAN, x, y: 10 },
      { state: State.ACTIVE, x, y: 10 },
      { state: State.END, x, y: 10 },
    ]);
  });
}

/** The strip over `card` that screen readers and end-to-end tests use (A-18). */
function cardTarget(card: Card | undefined) {
  return screen.getByTestId(`hand-tap-${String(card)}`);
}

/** A screen reader's double tap on `card`. */
async function activate(card: Card): Promise<void> {
  await fireEvent(cardTarget(card), "accessibilityAction", {
    nativeEvent: { actionName: "activate" },
  });
}

/** The held end of the round that `events` finish, as the feed holds it. */
function withRoundEnd(table: TableSnapshot, events: readonly GameEvent[]): TableSnapshot {
  const index = events.reduce(
    (last, event, at) =>
      event.type === "roundScored" || event.type === "roundCancelled" ? at : last,
    -1,
  );
  const event = events[index];
  if (event?.type !== "roundScored" && event?.type !== "roundCancelled") {
    throw new Error("no round end in the fixture");
  }
  return {
    ...table,
    game: { ...table.game, pendingEvents: events.slice(index) },
    roundEnd: { id: 7, event },
  };
}

describe("TableView in the auction", () => {
  it("bids the chosen contract, or passes", async () => {
    const table = tableSnapshot(playUntil(awaits("auction")));
    const handlers = await renderTable(table);
    expect(screen.getByTestId("bid-picker")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("bid-pass"));
    expect(handlers.onPass).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId("bid-number-6"));
    await fireEvent.press(screen.getByTestId("bid-strain-3"));
    await fireEvent.press(screen.getByTestId("bid-submit"));
    expect(handlers.onBid).toHaveBeenCalledWith({ tricks: 6, strain: 3 });
  });

  it("shows no picker while another player bids", async () => {
    const table = tableSnapshot(playUntil(awaits("auction", 1)));
    await renderTable(table);
    expect(screen.queryByTestId("bid-picker")).toBeNull();
  });
});

describe("TableView in a frisch", () => {
  it("passes the three cards chosen in the hand", async () => {
    const table = tableSnapshot(playUntil(awaits("frisch"), { choose: passFirst }));
    const handlers = await renderTable(table);
    expect(screen.getByTestId("frisch-panel")).toBeTruthy();

    const hand = handOrder(table.game.view.hand);
    const chosen = [hand[0], hand[4], hand[8]].filter((card) => card !== undefined);
    for (const card of chosen) {
      await tapCard(table, card);
    }
    expect(cardTarget(hand[4]).props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByTestId("frisch-confirm"));
    expect(handlers.onFrisch).toHaveBeenCalledTimes(1);
    expect([...(handlers.onFrisch.mock.calls[0]?.[0] ?? [])].sort()).toEqual([...chosen].sort());
  });
});

describe("TableView in the declarations", () => {
  it("declares the chosen number of tricks", async () => {
    const table = tableSnapshot(playUntil(awaits("declaration")));
    const handlers = await renderTable(table);
    expect(screen.getByTestId("declaration-panel")).toBeTruthy();

    const open = table.game.legalActions.flatMap((action) =>
      action.type === "declare" ? [action.tricks] : [],
    );
    const tricks = open.at(-1);
    if (tricks === undefined) {
      throw new Error("nothing to declare");
    }
    await fireEvent.press(screen.getByTestId(`declare-${String(tricks)}`));
    await fireEvent.press(screen.getByTestId("declaration-submit"));
    expect(handlers.onDeclare).toHaveBeenCalledWith(tricks);
  });

  it("keeps the opponents' row and shows the total so far (A-26)", async () => {
    const table = tableSnapshot(
      playUntil(
        (state) =>
          awaits("declaration")(state) &&
          state.phase === "declaration" &&
          state.declarations.some((tricks) => tricks !== null),
      ),
    );
    await renderTable(table);
    for (const side of ["left", "top", "right"]) {
      expect(screen.getByTestId(`seat-${side}`)).toBeTruthy();
    }
    expect(screen.queryByTestId("seat-bottom")).toBeNull();
    expect(screen.getAllByText(/^Declared \d+$/).length).toBeGreaterThan(0);
    expect(screen.getByTestId("declaration-so-far").props.children).toMatch(/^Total so far: \d+$/);
  });
});

describe("TableView in play", () => {
  it("raises a legal card on the first tap and plays it on the second", async () => {
    const table = tableSnapshot(playUntil(awaits("play")));
    const handlers = await renderTable(table);
    const legal = table.game.legalActions.flatMap((action) =>
      action.type === "play" ? [action.card] : [],
    );
    const card = legal[0];
    if (card === undefined) {
      throw new Error("no legal card");
    }
    await tapCard(table, card);
    expect(handlers.onPlay).not.toHaveBeenCalled();
    await tapCard(table, card);
    expect(handlers.onPlay).toHaveBeenCalledWith(card);
  });

  it("never plays a card that does not follow suit", async () => {
    // Someone else led a suit the human holds, so some cards may not be played.
    const fixture = playUntil(
      (state) =>
        awaits("play")(state) &&
        getLegalActions(state, 0).length < handOrder(getPlayerView(state, 0).hand).length,
    );
    const table = tableSnapshot(fixture);
    const legal = new Set(
      table.game.legalActions.flatMap((action) => (action.type === "play" ? [action.card] : [])),
    );
    const illegal = handOrder(table.game.view.hand).find((card) => !legal.has(card));
    if (illegal === undefined) {
      throw new Error("no illegal card in the fixture");
    }
    const handlers = await renderTable(table);
    await tapCard(table, illegal);
    await tapCard(table, illegal);
    await activate(illegal);
    expect(handlers.onPlay).not.toHaveBeenCalled();
    expect(cardTarget(illegal).props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe("TableView with a screen reader (A-18)", () => {
  it("reads each hand card once, by name", async () => {
    const table = tableSnapshot(playUntil(awaits("play")));
    await renderTable(table);
    const card = handOrder(table.game.view.hand)[0];
    if (card === undefined) {
      throw new Error("empty hand");
    }
    expect(screen.getAllByLabelText(cardName(createTranslator("en"), card))).toHaveLength(1);
  });

  it("plays a legal card on a single activation", async () => {
    const table = tableSnapshot(playUntil(awaits("play")));
    const handlers = await renderTable(table);
    const card = table.game.legalActions.flatMap((action) =>
      action.type === "play" ? [action.card] : [],
    )[0];
    if (card === undefined) {
      throw new Error("no legal card");
    }
    expect(cardTarget(card).props.accessibilityHint).toBe("Plays the card");
    await activate(card);
    expect(handlers.onPlay).toHaveBeenCalledWith(card);
  });

  it("picks and puts back frisch cards", async () => {
    const table = tableSnapshot(playUntil(awaits("frisch"), { choose: passFirst }));
    await renderTable(table);
    const card = handOrder(table.game.view.hand)[2];
    if (card === undefined) {
      throw new Error("empty hand");
    }
    await activate(card);
    expect(cardTarget(card).props.accessibilityState).toMatchObject({ selected: true });
    await activate(card);
    expect(cardTarget(card).props.accessibilityState).toMatchObject({ selected: false });
  });
});

describe("TableView seats in a frisch", () => {
  const SIDES = /^seat-(left|top|right)$/;
  const seatOrder = () => screen.getAllByTestId(SIDES).map((seat) => seat.props.testID as string);

  it.each(["auction", "frisch", "declaration"] as const)(
    "seats the opponents in a row as around the table in the %s",
    async (phase) => {
      const names = ["", "Next", "Across", "Last"] as const;
      const options = phase === "frisch" ? { choose: passFirst } : {};
      await renderTable(tableSnapshot(playUntil(awaits(phase), options)), "en", names);
      expect(seatOrder()).toEqual(["seat-left", "seat-top", "seat-right"]);
      // Play moves to the right: the next player sits on the right.
      expect(within(screen.getByTestId("seat-right")).getByText("Next")).toBeTruthy();
      expect(within(screen.getByTestId("seat-top")).getByText("Across")).toBeTruthy();
      expect(within(screen.getByTestId("seat-left")).getByText("Last")).toBeTruthy();
    },
  );

  it("keeps the row while the others still choose", async () => {
    const table = tableSnapshot(
      playUntil((state) => state.phase === "frisch" && !getActivePlayers(state).includes(0), {
        choose: passFirst,
      }),
    );
    await renderTable(table);
    expect(screen.queryByTestId("frisch-panel")).toBeNull();
    expect(seatOrder()).toEqual(["seat-left", "seat-top", "seat-right"]);
  });

  it("shows the cards crossing the table, though the next auction has begun", async () => {
    const fixture = playUntil(
      (state) => state.phase === "auction" && state.frischCount === 1 && state.highestBid === null,
      { choose: passFirst },
    );
    const event = fixture.events.find((each) => each.type === "frischCompleted");
    if (event === undefined) {
      throw new Error("no frisch in the fixture");
    }
    await renderTable({ ...tableSnapshot(fixture), animation: { id: 5, event } });
    expect(screen.getByTestId("frisch-pass")).toBeTruthy();
    // Around the table: the player across comes first, then the sides.
    expect(seatOrder()).toEqual(["seat-top", "seat-left", "seat-right"]);
  });
});

describe("TableView at the end of a round", () => {
  it("leaves the table to the summary, each name on one line", async () => {
    const fixture = playUntil((state) => state.roundsPlayed === 1);
    const names = ["", "Quartermaster", "Sergeant Spades", "Clubs Commander"] as const;
    await renderTable(withRoundEnd(tableSnapshot(fixture), fixture.events), "en", names);
    expect(screen.queryByTestId(/^seat-/)).toBeNull();
    for (const name of names.slice(1)) {
      expect(screen.getByText(name).props).toMatchObject({
        numberOfLines: 1,
        ellipsizeMode: "tail",
      });
    }
  });

  it("shows the summary and goes on when asked", async () => {
    const fixture = playUntil((state) => state.roundsPlayed === 1);
    const table = withRoundEnd(tableSnapshot(fixture), fixture.events);
    const handlers = await renderTable(table);
    expect(screen.getByTestId("round-summary")).toBeTruthy();
    for (const player of [0, 1, 2, 3]) {
      expect(screen.getByTestId(`round-summary-${String(player)}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId("round-summary-continue"));
    expect(handlers.onAnimationDone).toHaveBeenCalledWith(7);
  });

  it("keeps the bid sheet closed until the summary is read, when the human opens the next auction", async () => {
    const fixture = playUntil(
      (state) =>
        state.roundsPlayed > 0 &&
        state.phase === "auction" &&
        state.toAct === 0 &&
        state.highestBid === null,
      { rounds: 8 },
    );
    const table = tableSnapshot(fixture);
    expect(table.game.legalActions.length).toBeGreaterThan(0);
    await renderTable(withRoundEnd(table, fixture.events));
    expect(screen.getByTestId("round-summary-continue")).toBeTruthy();
    expect(screen.queryByTestId("bid-picker")).toBeNull();
  });
});

describe("TableView first-game tips (R-05)", () => {
  it.each([
    ["auction", "auction"],
    ["declaration", "declaration"],
    ["play", "play"],
  ] as const)("explains the %s when the human is to act", async (phase, tip) => {
    await renderTable(tableSnapshot(playUntil(awaits(phase))));
    expect(screen.getByTestId(`tip-${tip}`)).toBeTruthy();
  });

  it("explains a frisch", async () => {
    await renderTable(tableSnapshot(playUntil(awaits("frisch"), { choose: passFirst })));
    expect(screen.getByTestId("tip-frisch")).toBeTruthy();
  });

  it("explains the scores at the round summary", async () => {
    const fixture = playUntil((state) => state.roundsPlayed === 1);
    await renderTable(withRoundEnd(tableSnapshot(fixture), fixture.events));
    expect(screen.getByTestId("tip-summary")).toBeTruthy();
  });

  it("shows nothing while another player acts", async () => {
    await renderTable(tableSnapshot(playUntil(awaits("auction", 1))));
    expect(screen.queryByTestId("tip-close")).toBeNull();
  });
});

describe("TableView at game over", () => {
  it("ranks the players on the scoreboard, highest first (A-27)", async () => {
    const table = tableSnapshot(playUntil((state) => state.phase === "gameOver"));
    await renderTable(table);
    await fireEvent.press(screen.getByTestId("game-over-scoreboard"));
    expect(screen.getByText("Round 2 of 2")).toBeTruthy();
    const labels = [0, 1, 2, 3].map(
      (index) =>
        screen.getByTestId(`scoreboard-standing-${String(index)}`).props
          .accessibilityLabel as string,
    );
    expect(labels[0]).toMatch(/^(1st place|Tied for 1st), /);
    const shown = labels.map((label) =>
      Number(/(-?\d+) pts$/.exec(label.replace(/[\u200e]/g, "").replace("\u2212", "-"))?.[1]),
    );
    expect(shown).toEqual([...shown].sort((a, b) => b - a));
  });

  it("leaves the table to the result", async () => {
    await renderTable(tableSnapshot(playUntil((state) => state.phase === "gameOver")));
    expect(screen.getByTestId("game-over")).toBeTruthy();
    expect(screen.queryByTestId(/^seat-/)).toBeNull();
  });

  it("offers a new game, the scoreboard and home", async () => {
    const table = tableSnapshot(playUntil((state) => state.phase === "gameOver"));
    const handlers = await renderTable(table);
    expect(screen.getByTestId("game-over")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("game-over-scoreboard"));
    expect(screen.getByTestId("scoreboard")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("scoreboard-close"));
    expect(screen.queryByTestId("scoreboard")).toBeNull();

    await fireEvent.press(screen.getByTestId("game-over-new-game"));
    expect(handlers.onNewGame).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId("game-over-home"));
    expect(handlers.onHome).toHaveBeenCalledTimes(1);
  });
});

describe("TableView languages", () => {
  it("keeps the scoreboard and the tips out of the table's left-to-right layout", async () => {
    await renderTable(tableSnapshot(playUntil((state) => state.phase === "gameOver")), "he");
    await fireEvent.press(screen.getByTestId("game-over-scoreboard"));
    expect(within(screen.getByTestId("table")).queryByTestId("scoreboard")).toBeNull();
    expect(screen.getByTestId("scoreboard")).toBeTruthy();
  });

  it.each(["en", "he"] as const)("shows the auction in %s", async (language) => {
    const table = tableSnapshot(playUntil(awaits("auction")));
    await renderTable(table, language);
    expect(screen.getByText(language === "en" ? "Your bid" : "ההצעה שלך")).toBeTruthy();
    expect(screen.getByTestId("bid-picker")).toBeTruthy();
  });
});

describe("TableView sheets in each language", () => {
  const alignOf = (testID: string, text: string | RegExp) =>
    within(screen.getByTestId(testID))
      .getAllByText(text)
      .map((node) => StyleSheet.flatten(node.props.style as StyleProp<TextStyle>)?.textAlign);

  // The table is left to right in every language, so the side is set outright.
  it.each([
    ["en", "left"],
    ["he", "right"],
  ] as const)(
    "starts the bid sheet's headings on the reading side in %s",
    async (language, side) => {
      const t = createTranslator(language);
      await renderTable(tableSnapshot(playUntil(awaits("auction"))), language);
      for (const key of ["title", "tricks", "trump"] as const) {
        expect(alignOf("bid-picker", t(`gameScreen.bidPicker.${key}`))).toEqual([side]);
      }
    },
  );

  it.each([
    ["en", "left"],
    ["he", "right"],
  ] as const)(
    "starts the declaration's lines on the reading side in %s",
    async (language, side) => {
      await renderTable(tableSnapshot(playUntil(awaits("declaration"))), language);
      const status = screen.getByTestId("declaration-status");
      expect(StyleSheet.flatten(status.props.style as StyleProp<TextStyle>)?.textAlign).toBe(side);
    },
  );
});

describe("TableView text size (A-18)", () => {
  it("caps how far the table's text grows", async () => {
    await renderTable(tableSnapshot(playUntil(awaits("auction"))));
    expect(screen.getByText("Your bid").props.maxFontSizeMultiplier).toBe(TABLE_MAX_FONT_SCALE);
    expect(screen.getByText("Pass").props.maxFontSizeMultiplier).toBe(TABLE_MAX_FONT_SCALE);
  });
});

describe("TableView with player names (A-21)", () => {
  const NAMES: PlayerNames = ["", "Sarge", "The Cook", "Night Watch"];
  // The human bids: the three opponents sit in a row above the bid sheet,
  // which stands in for the human's bar (A-26).
  const auction = () => tableSnapshot(playUntil(awaits("auction")));

  it("shows each opponent's name on their seat, and You for the human", async () => {
    await renderTable(auction(), "en", NAMES);
    for (const name of ["Sarge", "The Cook", "Night Watch"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    await renderTable(tableSnapshot(playUntil(awaits("play"))), "en", NAMES);
    expect(screen.getByText("You")).toBeTruthy();
  });

  it("tells a screen reader where a named player sits", async () => {
    await renderTable(auction(), "en", NAMES);
    expect(screen.getByTestId("seat-top").props.accessibilityLabel).toMatch(
      /^The Cook, Player across, /,
    );
  });

  it("numbers the players when the game has no names (A-25a)", async () => {
    await renderTable(auction());
    // In play order from the viewer: right, across, left.
    for (const name of ["Player 1", "Player 2", "Player 3"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(screen.getByLabelText(/^Player 2, Player across/)).toBeTruthy();
    expect(screen.queryByText("The Cook")).toBeNull();
  });
});

describe("TableView auction layout (A-26)", () => {
  it("seats the opponents in a row above the bid sheet on the human's turn", async () => {
    await renderTable(tableSnapshot(playUntil(awaits("auction"))));
    for (const side of ["left", "top", "right"]) {
      expect(screen.getByTestId(`seat-${side}`)).toBeTruthy();
    }
    // The sheet stands in for the human's bar and says what to beat.
    expect(screen.queryByTestId("seat-bottom")).toBeNull();
    expect(screen.getByTestId("bid-to-beat").props.children).toMatch(
      /^(To beat: .+ from Player \d|Minimum bid \d+)$/,
    );
    expect(screen.queryByTestId("table-centre")).toBeNull();
  });

  it("keeps the row while others bid, with the human's bar and the highest bid", async () => {
    // The human passes at once; the others are still bidding.
    const table = tableSnapshot(
      playUntil((state) => state.phase === "auction" && state.passed[0], { choose: passFirst }),
    );
    await renderTable(table);
    expect(screen.getByTestId("seat-top")).toBeTruthy();
    expect(screen.getByTestId("seat-bottom")).toBeTruthy();
    expect(screen.queryByTestId("bid-picker")).toBeNull();
    expect(screen.getByTestId("table-centre")).toBeTruthy();
    expect(screen.getAllByText("Passed").length).toBeGreaterThan(0);
  });
});

describe("TableView seat panels (A-25a)", () => {
  it("names unnamed seats by number, and shows the dealer and the contract in play", async () => {
    const table = tableSnapshot(playUntil(awaits("play")));
    await renderTable(table);
    const { view } = table.game;
    if (view.phase !== "play") {
      throw new Error("not in play");
    }
    expect(screen.getByText("Player 1")).toBeTruthy();
    expect(screen.getAllByText("Dealer")).toHaveLength(1);
    expect(screen.getAllByText("Contract")).toHaveLength(1);
  });

  it("shows trump as a chip, the round's balance and the viewer's turn (A-25b)", async () => {
    const table = tableSnapshot(playUntil(awaits("play")));
    await renderTable(table);
    expect(screen.getByTestId("table-centre").props.accessibilityLabel).toMatch(
      /^Trump .* · (Over|Under) by \d+$/,
    );
    expect(screen.getByText(/^(Over|Under) by \d+$/)).toBeTruthy();
    // The viewer plays now: their bar says what the turn asks.
    expect(screen.getByText(/^Your turn( · (lead|follow .+))?$/)).toBeTruthy();
  });
});

describe("TableView on a short screen", () => {
  /** The table of a 16:9 Android phone with a three-button navigation bar. */
  async function layOut(height: number) {
    await fireEvent(screen.getByTestId("table"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 411, height } },
    });
  }
  const SHORT = 603;
  const heightOf = (testID: string) =>
    StyleSheet.flatten(screen.getByTestId(testID).props.style as StyleProp<ViewStyle>)?.height;

  it("makes the bid sheet lower, its buttons still a full touch target", async () => {
    await renderTable(tableSnapshot(playUntil(awaits("auction"))));
    expect(heightOf("bid-number-13")).toBe(48);
    expect(heightOf("bid-pass")).toBe(52);
    await layOut(SHORT);
    expect(heightOf("bid-number-13")).toBe(MIN_TOUCH_SIZE);
    expect(heightOf("bid-pass")).toBe(MIN_TOUCH_SIZE);
  });

  it("gives the player across a low bar, with their name, tricks and cards left", async () => {
    await renderTable(tableSnapshot(playUntil(awaits("play"))));
    const top = () =>
      StyleSheet.flatten(screen.getByTestId("seat-top").props.style as StyleProp<ViewStyle>);
    expect(top()?.flexDirection).toBeUndefined();
    await layOut(SHORT);
    expect(top()?.flexDirection).toBe("row");
    expect(within(screen.getByTestId("seat-top")).getByText("Player 2")).toBeTruthy();
    expect(within(screen.getByTestId("seat-top")).getByText(/^\d+$/)).toBeTruthy();
  });
});
