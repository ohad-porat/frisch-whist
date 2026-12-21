import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";

import { renderInApp } from "../test/render";

import { AppButton } from "./AppButton";

describe("AppButton", () => {
  it("calls onPress when pressed", async () => {
    const onPress = jest.fn();
    await renderInApp(<AppButton title="Go" onPress={onPress} />);
    await fireEvent.press(screen.getByText("Go"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps a row button's title on one line, shrinking it to fit (A-24)", async () => {
    await renderInApp(
      <>
        <AppButton title="Settings" size="medium" inRow onPress={() => undefined} />
        <AppButton title="New game" size="large" onPress={() => undefined} />
      </>,
    );
    expect(screen.getByText("Settings").props).toMatchObject({
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
    });
    expect(screen.getByText("New game").props.numberOfLines).toBeUndefined();
  });
});
