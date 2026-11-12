/**
 * Errors thrown by the engine. They carry a stable `code` plus structured
 * `data` instead of user-facing text; the app translates codes for display.
 * The `message` is for developers only (logs, test output).
 */
export class EngineError extends Error {
  readonly code: string;
  readonly data: Readonly<Record<string, unknown>>;

  constructor(code: string, data: Readonly<Record<string, unknown>> = {}) {
    super(`${code} ${JSON.stringify(data)}`);
    this.name = "EngineError";
    this.code = code;
    this.data = data;
  }
}
