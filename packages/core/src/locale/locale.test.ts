import { describe, expect, it } from "vitest";
import {
  detectBrowserLocale,
  matchSupportedLocale,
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

describe("matchSupportedLocale", () => {
  it("returns null for unsupported tags", () => {
    expect(matchSupportedLocale("fr")).toBeNull();
    expect(matchSupportedLocale("")).toBeNull();
    expect(matchSupportedLocale(null)).toBeNull();
  });

  it("matches supported tags", () => {
    expect(matchSupportedLocale("es-MX")).toBe("es");
    expect(matchSupportedLocale("en-GB")).toBe("en");
  });
});

describe("detectBrowserLocale", () => {
  it("picks first supported language from list", () => {
    expect(detectBrowserLocale({ languages: ["fr-FR", "es-MX", "en"] })).toBe("es");
    expect(detectBrowserLocale({ languages: ["en-US", "es"] })).toBe("en");
  });

  it("parses Accept-Language", () => {
    expect(
      detectBrowserLocale({
        languages: [],
        acceptLanguage: "fr-FR,fr;q=0.9,es-ES;q=0.8,en;q=0.7",
      }),
    ).toBe("es");
  });

  it("returns null when nothing matches", () => {
    expect(detectBrowserLocale({ languages: ["fr", "de"], acceptLanguage: "it" })).toBeNull();
  });
});

describe("resolveSessionLocale", () => {
  it("host lock ignores settings and browser", () => {
    expect(
      resolveSessionLocale({
        localeLocked: true,
        queryLocale: "es",
        settingsOverride: "en",
        browserLocale: "en",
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
        browserLocale: "en",
        configLocale: "en",
      }),
    ).toBe("es");
  });

  it("settings then query then browser then config", () => {
    expect(
      resolveSessionLocale({
        settingsOverride: "es",
        queryLocale: "en",
        browserLocale: "en",
        configLocale: "en",
      }),
    ).toBe("es");
    expect(
      resolveSessionLocale({
        queryLocale: "es",
        browserLocale: "en",
        configLocale: "en",
      }),
    ).toBe("es");
    expect(
      resolveSessionLocale({
        browserLocale: "es",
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
