import type { Player } from "@frisch-whist/engine";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

import type { ShownEvents } from "../game/tableFeed";
import { useI18n } from "../i18n";
import type { PlayerNames } from "../names/names";

import { announcementSince } from "./announcements";

/** Whether VoiceOver or TalkBack is on, following changes while the app runs. */
export function useScreenReader(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (mounted) {
        setEnabled(value);
      }
    });
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setEnabled);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

/**
 * Announces the game to a screen reader as the table shows it (A-18): each
 * step's new events, then "Your turn" when the human is to act. Silent when
 * no screen reader is on. What was on the table when it mounted (a resumed
 * game) is not announced.
 */
export function useAnnouncements(
  shown: ShownEvents,
  viewer: Player,
  names: PlayerNames,
  yourTurn: boolean,
): void {
  const { t } = useI18n();
  const screenReader = useScreenReader();
  const lastCount = useRef(shown.count);
  const wasYourTurn = useRef(yourTurn);

  useEffect(() => {
    const turnStarted = yourTurn && !wasYourTurn.current;
    wasYourTurn.current = yourTurn;
    const { text, count } = announcementSince(
      t,
      shown,
      lastCount.current,
      viewer,
      names,
      turnStarted,
    );
    lastCount.current = count;
    if (!screenReader || text === null) {
      return;
    }
    if (Platform.OS === "ios") {
      // Queued, so it waits for VoiceOver to finish what it is reading.
      AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
    } else {
      AccessibilityInfo.announceForAccessibility(text);
    }
  }, [t, shown, viewer, names, yourTurn, screenReader]);
}
