import { describe, expect, it } from "vitest";
import {
  normalizeLocale,
  resolveSessionLocale,
  localeSpeechLabel,
} from "./locale.js";

describe("normalizeLocale", () => {
  it("maps common tags", () => {
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("es-ES")).toBe("es");
    expect(normalizeLocale("ES-mx")).toBe("es");
    expect(normalizeLocale("en-US")).toBe("en");
  });

  it("falls back for unknown", () => {
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale("")).toBe("en");
    expect(normalizeLocale(null)).toBe("en");
  });
});

describe("resolveSessionLocale", () => {
  it("host lock ignores settings", () => {
    expect(
      resolveSessionLocale({
        localeLocked: true,
        queryLocale: "es",
        settingsOverride: "en",
        configLocale: "en",
      }),
    ).toBe("es");
  });

  it("attempt locale wins when unlocked", () => {
    expect(
      resolveSessionLocale({
        localeLocked: false,
        attemptLocale: "es",
        settingsOverride: "en",
        configLocale: "en",
      }),
    ).toBe("es");
  });

  it("settings then query then config", () => {
    expect(
      resolveSessionLocale({
        settingsOverride: "es",
        queryLocale: "en",
        configLocale: "en",
      }),
    ).toBe("es");
    expect(
      resolveSessionLocale({
        queryLocale: "es",
        configLocale: "en",
      }),
    ).toBe("es");
    expect(resolveSessionLocale({ configLocale: "es" })).toBe("es");
    expect(resolveSessionLocale({})).toBe("en");
  });
});

describe("localeSpeechLabel", () => {
  it("labels languages for prompts", () => {
    expect(localeSpeechLabel("es")).toBe("Spanish");
    expect(localeSpeechLabel("en")).toBe("English");
  });
});
