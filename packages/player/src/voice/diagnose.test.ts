import { describe, expect, it, vi } from "vitest";
import {
  diagnoseVoiceError,
  ensureAudioInputsAvailable,
  probeMicrophoneAccess,
} from "./diagnose.js";

describe("diagnoseVoiceError", () => {
  it("maps NotAllowedError to MIC_DENIED", () => {
    const err = Object.assign(new Error("Permission denied"), { name: "NotAllowedError" });
    expect(diagnoseVoiceError(err).code).toBe("MIC_DENIED");
  });

  it("maps NotFoundError to MIC_NOT_FOUND", () => {
    const err = Object.assign(new Error("Requested device not found"), { name: "NotFoundError" });
    expect(diagnoseVoiceError(err).code).toBe("MIC_NOT_FOUND");
  });
});

describe("ensureAudioInputsAvailable", () => {
  it("returns inputs when the list is already non-empty", async () => {
    const probe = vi.fn();
    const inputs = await ensureAudioInputsAvailable(
      async () => [{ deviceId: "mic-1", kind: "audioinput", label: "Built-in", groupId: "g" }],
      probe,
    );
    expect(inputs).toHaveLength(1);
    expect(probe).not.toHaveBeenCalled();
  });

  it("probes then re-lists when the first list is empty", async () => {
    const stop = vi.fn();
    const probe = vi.fn(async () => ({ getTracks: () => [{ stop }] }) as unknown as MediaStream);
    let calls = 0;
    const inputs = await ensureAudioInputsAvailable(async () => {
      calls += 1;
      if (calls === 1) return [];
      return [{ deviceId: "mic-1", kind: "audioinput", label: "USB", groupId: "g" }];
    }, probe);
    expect(probe).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
    expect(inputs[0]?.deviceId).toBe("mic-1");
  });

  it("throws MIC_DENIED when probe is blocked", async () => {
    const probe = vi.fn(async () => {
      throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
    });
    await expect(ensureAudioInputsAvailable(async () => [], probe)).rejects.toMatchObject({
      code: "MIC_DENIED",
    });
  });

  it("throws MIC_NOT_FOUND when probe finds nothing", async () => {
    const probe = vi.fn(async () => {
      throw Object.assign(new Error("not found"), { name: "NotFoundError" });
    });
    await expect(ensureAudioInputsAvailable(async () => [], probe)).rejects.toMatchObject({
      code: "MIC_NOT_FOUND",
    });
  });

  it("throws MIC_NOT_FOUND when probe works but list stays empty", async () => {
    const probe = vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] }) as unknown as MediaStream);
    await expect(ensureAudioInputsAvailable(async () => [], probe)).rejects.toMatchObject({
      code: "MIC_NOT_FOUND",
    });
  });
});

describe("probeMicrophoneAccess", () => {
  it("stops tracks after probing", async () => {
    const stop = vi.fn();
    await probeMicrophoneAccess(async () => ({ getTracks: () => [{ stop }] }) as unknown as MediaStream);
    expect(stop).toHaveBeenCalledOnce();
  });
});
