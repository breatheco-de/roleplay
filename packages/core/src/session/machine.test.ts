import { describe, expect, it } from "vitest";
import { createInitialMachineState, transition } from "./machine.js";

describe("session machine", () => {
  it("boots to ready then format_prompt when format missing", () => {
    let s = createInitialMachineState("practice");
    s = transition(s, { type: "PACKAGE_VALIDATED" });
    expect(s.phase).toBe("ready");
    s = transition(s, { type: "FORMAT_MISSING" });
    expect(s.phase).toBe("format_prompt");
  });

  it("routes voice format through voice_devices", () => {
    let s = createInitialMachineState();
    s = transition(s, { type: "PACKAGE_VALIDATED" });
    s = transition(s, { type: "FORMAT_KNOWN", format: "voice" });
    expect(s.phase).toBe("voice_devices");
    expect(s.format).toBe("voice");
    s = transition(s, { type: "VOICE_DEVICES_DONE" });
    expect(s.phase).toBe("briefing");
  });

  it("runs conversation to scored", () => {
    let s = createInitialMachineState();
    s = transition(s, { type: "PACKAGE_VALIDATED" });
    s = transition(s, { type: "FORMAT_KNOWN", format: "chat" });
    expect(s.phase).toBe("briefing");
    s = transition(s, { type: "BEGIN_CONVERSATION" });
    expect(s.phase).toBe("in_session");
    s = transition(s, { type: "END_CONVERSATION" });
    expect(s.phase).toBe("debrief");
    s = transition(s, { type: "RUBRIC_FINAL" });
    expect(s.phase).toBe("scored");
    s = transition(s, { type: "ACKNOWLEDGE" });
    expect(s.phase).toBe("ended");
  });

  it("rejects illegal transition by leaving state unchanged", () => {
    const s = createInitialMachineState();
    const next = transition(s, { type: "BEGIN_CONVERSATION" });
    expect(next.phase).toBe("boot");
  });
});
