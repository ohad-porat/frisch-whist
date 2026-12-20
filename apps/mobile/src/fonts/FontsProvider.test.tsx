import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { FONT_TIMEOUT_MS, FontsProvider } from "./FontsProvider";

// What `useFonts` reports, set by each test.
let mockFontState: [boolean, Error | null] = [false, null];
jest.mock("expo-font", () => ({
  useFonts: () => mockFontState,
}));

// `preventAutoHideAsync` runs once, when the provider's module loads, and
// stays pending until the first test releases it; the tests run in order.
// The state lives in the mock, since the module loads before this file's
// own variables are set.
interface SplashMock {
  readonly calls: string[];
  readonly releaseHold: () => void;
}
jest.mock("expo-splash-screen", () => {
  const calls: string[] = [];
  let release: () => void = () => undefined;
  return {
    calls,
    releaseHold: () => {
      release();
    },
    preventAutoHideAsync: () =>
      new Promise<void>((resolve) => {
        release = () => {
          calls.push("held");
          resolve();
        };
      }),
    hideAsync: () => {
      calls.push("hidden");
      return Promise.resolve();
    },
  };
});
const splash = jest.requireMock<SplashMock>("expo-splash-screen");

describe("FontsProvider and the splash screen", () => {
  beforeEach(() => {
    splash.calls.length = 0;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("hides the splash screen only once it is held, however fast the fonts load", async () => {
    mockFontState = [true, null];
    await render(
      <FontsProvider>
        <Text>ready</Text>
      </FontsProvider>,
    );
    expect(screen.getByText("ready")).toBeTruthy();
    // The fonts are in, but the hold has not finished: no hide yet.
    expect(splash.calls).toEqual([]);
    await act(async () => {
      splash.releaseHold();
      await Promise.resolve();
    });
    expect(splash.calls).toEqual(["held", "hidden"]);
  });

  it("shows the app in the system font when the fonts never load", async () => {
    mockFontState = [false, null];
    await render(
      <FontsProvider>
        <Text>ready</Text>
      </FontsProvider>,
    );
    expect(screen.queryByText("ready")).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(FONT_TIMEOUT_MS);
      await Promise.resolve();
    });
    expect(screen.getByText("ready")).toBeTruthy();
    // The hold was released in the first test.
    expect(splash.calls).toEqual(["hidden"]);
  });
});
