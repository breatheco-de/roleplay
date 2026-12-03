import { describe, expect, it } from "vitest";
import { isGarbageTranscript } from "./isGarbageTranscript.js";

describe("isGarbageTranscript", () => {
  it("rejects empty and tiny noise", () => {
    expect(isGarbageTranscript("")).toBe(true);
    expect(isGarbageTranscript("  ")).toBe(true);
    expect(isGarbageTranscript("a")).toBe(true);
    expect(isGarbageTranscript("...")).toBe(true);
  });

  it("rejects repeated short tokens", () => {
    expect(isGarbageTranscript("um um um")).toBe(true);
  });

  it("accepts real phrases", () => {
    expect(isGarbageTranscript("We missed SLA targets last quarter")).toBe(false);
    expect(isGarbageTranscript("Perdimos los SLA el trimestre pasado")).toBe(false);
  });
});
