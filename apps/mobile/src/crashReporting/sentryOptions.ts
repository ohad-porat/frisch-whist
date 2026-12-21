import type { ReactNativeOptions } from "@sentry/react-native";

type Breadcrumb = Parameters<NonNullable<ReactNativeOptions["beforeBreadcrumb"]>>[0];
type ErrorEvent = Parameters<NonNullable<ReactNativeOptions["beforeSend"]>>[0];

/**
 * Sentry options for crash and error reporting only (R-03).
 *
 * Returns `undefined`, meaning "do not start Sentry", in development and
 * whenever no DSN is set, so dev, tests and CI builds never report anything.
 * Release builds report crashes and errors and nothing else: no tracing,
 * no session tracking (that would be usage analytics), no screenshots, and
 * no personal data.
 */
export function buildSentryOptions(
  dsn: string | undefined,
  isDev: boolean,
): ReactNativeOptions | undefined {
  if (isDev || dsn === undefined || dsn === "") {
    return undefined;
  }
  return {
    dsn,
    sendDefaultPii: false,
    enableAutoSessionTracking: false,
    enableAutoPerformanceTracing: false,
    enableAppStartTracking: false,
    enableNativeFramesTracking: false,
    enableStallTracking: false,
    enableUserInteractionTracing: false,
    enableCaptureFailedRequests: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeBreadcrumb: dropConsoleBreadcrumb,
    beforeSend: stripUser,
  };
}

/** Console output can quote what the player typed (e.g. names): keep it out. */
export function dropConsoleBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  return breadcrumb.category === "console" ? null : breadcrumb;
}

/** Reports never identify the player, not even by an anonymous ID or IP. */
export function stripUser(event: ErrorEvent): ErrorEvent {
  delete event.user;
  return event;
}
