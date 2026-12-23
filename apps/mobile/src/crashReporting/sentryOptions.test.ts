import { describe, expect, it } from "vitest";

import { buildSentryOptions, dropTextBreadcrumb, stripIds } from "./sentryOptions";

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

describe("dropTextBreadcrumb", () => {
  it.each(["console", "touch", "ui.multiClick"])("drops %s, which can quote names", (category) => {
    expect(dropTextBreadcrumb({ category, message: "Dana" })).toBeNull();
  });

  it("keeps the rest", () => {
    const navigation = { category: "navigation", message: "Game" };
    expect(dropTextBreadcrumb(navigation)).toBe(navigation);
  });
});

describe("stripIds", () => {
  it("removes the user and the installation ID from an event", () => {
    const event = stripIds({
      type: undefined,
      message: "boom",
      user: { id: "device-id", ip_address: "{{auto}}" },
      contexts: { device: { id: "device-id", model: "Pixel" } },
    });
    expect(event.user).toBeUndefined();
    expect(event.contexts?.device).toEqual({ model: "Pixel" });
    expect(event.message).toBe("boom");
  });
});
