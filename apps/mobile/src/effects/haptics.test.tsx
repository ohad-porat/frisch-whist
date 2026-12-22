import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import { Platform, Vibration } from "react-native";

import { playHaptic } from "./haptics";

jest.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success", Error: "error" },
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
}));

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("playHaptic", () => {
  it("vibrates at the phone's default strength on Android", () => {
    jest.replaceProperty(Platform, "OS", "android");
    const vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => undefined);
    playHaptic("tap");
    expect(vibrate).toHaveBeenCalledWith([0, 100]);
    expect(impactAsync).not.toHaveBeenCalled();
  });

  it("uses the system haptics on iOS", () => {
    jest.replaceProperty(Platform, "OS", "ios");
    const vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => undefined);
    playHaptic("tap");
    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Light);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
