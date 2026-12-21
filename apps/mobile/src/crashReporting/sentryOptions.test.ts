import { describe, expect, it } from "vitest";

import { buildSentryOptions, dropConsoleBreadcrumb, stripUser } from "./sentryOptions";

const DSN = "https://key@o0.ingest.sentry.io/0";

describe("buildSentryOptions", () => {
  it("does not start Sentry in development", () => {
    expect(buildSentryOptions(DSN, true)).toBeUndefined();
  });

  it("does not start Sentry without a DSN", () => {
    expect(buildSentryOptions(undefined, false)).toBeUndefined();
    expect(buildSentryOptions("", false)).toBeUndefined();
  });

  it("reports errors only: no personal data, sessions, tracing or screenshots", () => {
    const options = buildSentryOptions(DSN, false);
    expect(options).toMatchObject({
      dsn: DSN,
      sendDefaultPii: false,
      enableAutoSessionTracking: false,
      enableAutoPerformanceTracing: false,
      enableUserInteractionTracing: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
    });
    expect(options?.tracesSampleRate).toBeUndefined();
  });
});

describe("dropConsoleBreadcrumb", () => {
  it("drops console breadcrumbs and keeps the rest", () => {
    expect(dropConsoleBreadcrumb({ category: "console", message: "Dana" })).toBeNull();
    const touch = { category: "touch", message: "Play" };
    expect(dropConsoleBreadcrumb(touch)).toBe(touch);
  });
});

describe("stripUser", () => {
  it("removes the user from an event", () => {
    const event = stripUser({
      type: undefined,
      message: "boom",
      user: { id: "device-id", ip_address: "{{auto}}" },
    });
    expect(event.user).toBeUndefined();
    expect(event.message).toBe("boom");
  });
});
