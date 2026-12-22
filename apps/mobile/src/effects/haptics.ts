import {
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
} from "expo-haptics";
import { Platform, Vibration } from "react-native";

import type { HapticName } from "./gameEffects";

/**
 * Android vibrations in ms: wait, vibrate, wait, vibrate. `expo-haptics`
 * vibrates there at 12–24% of full strength, too weak to feel on some
 * phones; `Vibration` uses the phone's own default strength. Known limit:
 * on one tested phone only the longer patterns are felt, not the single tap.
 */
const ANDROID_PATTERNS: Readonly<Record<HapticName, number[]>> = {
  tap: [0, 100],
  success: [0, 100, 100, 100],
  failure: [0, 100, 100, 250],
};

function playIosHaptic(name: HapticName): Promise<void> {
  switch (name) {
    case "tap":
      return impactAsync(ImpactFeedbackStyle.Light);
    case "success":
      return notificationAsync(NotificationFeedbackType.Success);
    case "failure":
      return notificationAsync(NotificationFeedbackType.Error);
  }
}

/** Plays a haptic. A device without a vibrator simply does nothing. */
export function playHaptic(name: HapticName): void {
  if (Platform.OS === "android") {
    Vibration.vibrate(ANDROID_PATTERNS[name]);
    return;
  }
  playIosHaptic(name).catch((error: unknown) => {
    if (__DEV__) {
      console.warn("Haptic failed", error);
    }
  });
}
