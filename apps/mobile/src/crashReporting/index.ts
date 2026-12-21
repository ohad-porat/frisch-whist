import * as Sentry from "@sentry/react-native";

import { buildSentryOptions } from "./sentryOptions";

/**
 * Starts crash reporting in release builds that have a DSN (set through
 * `EXPO_PUBLIC_SENTRY_DSN` in the EAS build profile); does nothing otherwise.
 */
export function initCrashReporting(): void {
  // Expo inlines EXPO_PUBLIC_* variables at build time; they are strings.
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN as string | undefined;
  const options = buildSentryOptions(dsn, __DEV__);
  if (options !== undefined) {
    Sentry.init(options);
  }
}

/** Wraps the root component so render errors are reported too. */
export const wrapRoot = Sentry.wrap;
