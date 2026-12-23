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
    beforeBreadcrumb: dropTextBreadcrumb,
    beforeSend: stripIds,
  };
}

/**
 * Breadcrumbs that can quote what the player typed, such as names: console
 * output, and touches, which carry the accessibility label of what was touched.
 */
const TEXT_CATEGORIES: ReadonlySet<string | undefined> = new Set([
  "console",
  "touch",
  "ui.multiClick",
]);

export function dropTextBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  return TEXT_CATEGORIES.has(breadcrumb.category) ? null : breadcrumb;
}

/**
 * Removes the user and Sentry's random installation ID from errors reported
 * by JavaScript. Native crashes and freezes do not pass through here and keep
 * that ID, so the privacy policy (`site/privacy`) and the Play data safety
 * form declare it.
 */
export function stripIds(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.contexts?.device?.id;
  return event;
}
