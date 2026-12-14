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
});
