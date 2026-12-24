import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import { renderInApp } from "../test/render";

import { TextField } from "./TextField";

const LABEL = "Name";

/** Whether a finger on the field reaches it, or passes to what is around it. */
function takesTouches(): boolean {
  let node = screen.getByLabelText(LABEL).parent;
  while (node !== null) {
    if (node.props.pointerEvents === "none") {
      return false;
    }
    node = node.parent;
  }
  return true;
}

async function renderField() {
  await renderInApp(<TextField label={LABEL} value="דנה" onChangeText={() => undefined} />);
}

describe("TextField", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("leaves touches to the screen on Android until it is edited", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await renderField();
    expect(takesTouches()).toBe(false);

    await fireEvent(screen.getByLabelText(LABEL), "focus");
    expect(takesTouches()).toBe(true);

    await fireEvent(screen.getByLabelText(LABEL), "blur");
    expect(takesTouches()).toBe(false);
  });

  it("keeps its touches on iOS", async () => {
    await renderField();
    expect(takesTouches()).toBe(true);
  });
});
