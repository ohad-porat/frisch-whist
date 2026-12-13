import { useEffect, useRef, useState } from "react";

import { countValue } from "./countUp";

/**
 * `value`, counting to each new value over `durationMs` instead of jumping
 * (A-20). With a duration of 0 it follows `value` at once. Runs on the JS
 * thread: a few dozen renders of one text, at the end of a round only.
 */
export function useCountUp(value: number, durationMs: number): number {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value || durationMs <= 0) {
      shownRef.current = value;
      setShown(value);
      return undefined;
    }
    const start = Date.now();
    let frame = requestAnimationFrame(function step() {
      const next = countValue(from, value, (Date.now() - start) / durationMs);
      shownRef.current = next;
      setShown(next);
      if (next !== value) {
        frame = requestAnimationFrame(step);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value, durationMs]);

  return shown;
}
