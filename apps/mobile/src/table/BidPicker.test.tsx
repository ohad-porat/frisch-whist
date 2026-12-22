import { NO_TRUMP, Suit } from "@frisch-whist/engine";
import { describe, expect, it } from "@jest/globals";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { suitColorOn } from "../cards";
import { renderInApp } from "../test/render";

import { BidPicker } from "./BidPicker";
import { SUIT_SYMBOLS } from "./bidText";

const HEART = SUIT_SYMBOLS[Suit.Hearts];

/** The colour the heart is drawn in inside the button `testID`. */
function heartColor(testID: string) {
  const symbol = within(screen.getByTestId(testID)).getByText(HEART);
  return StyleSheet.flatten(symbol.props.style as object) as { color?: string };
}

describe("BidPicker", () => {
  it("keeps a chosen suit in its colour, on its button and in the bid", async () => {
    const strains = [NO_TRUMP, Suit.Clubs, Suit.Diamonds, Suit.Hearts, Suit.Spades] as const;
    await renderInApp(
      <BidPicker
        legal={strains.map((strain) => ({ type: "bid", player: 0, bid: { tricks: 5, strain } }))}
        toBeat=""
        received=""
        onBid={() => undefined}
        onPass={() => undefined}
      />,
    );
    const button = `bid-strain-${String(Suit.Hearts)}`;
    expect(heartColor(button).color).toBe(suitColorOn("light", Suit.Hearts, "two"));

    await fireEvent.press(screen.getByTestId(button));
    const red = suitColorOn("gold", Suit.Hearts, "two");
    expect(heartColor(button).color).toBe(red);
    expect(heartColor("bid-submit").color).toBe(red);
  });
});
