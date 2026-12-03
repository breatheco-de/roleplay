import { describe, expect, it } from "vitest";
import { splitTtsChunks } from "./runVoiceSession.js";

describe("splitTtsChunks", () => {
  it("keeps short text as one chunk", () => {
    expect(splitTtsChunks("Hola — ¿listo?")).toEqual(["Hola — ¿listo?"]);
  });

  it("isolates the first sentence for faster TTS start", () => {
    const text =
      "Hola Alejandro — soy Priya Okonkwo, hiring manager. Gracias por acompañarme. Me gustaría hablar del proyecto.";
    const chunks = splitTtsChunks(text);
    expect(chunks[0]).toBe("Hola Alejandro — soy Priya Okonkwo, hiring manager.");
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join(" ")).toBe(text);
  });

  it("returns empty for blank input", () => {
    expect(splitTtsChunks("   ")).toEqual([]);
  });
});
