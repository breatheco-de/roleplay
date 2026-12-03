import type { MediaDeviceInfoLike, VoiceErrorCode } from "@breatheco-de/roleplay-core";

export type VoiceDiagnosis = {
  code: VoiceErrorCode;
  title: string;
  steps: string[];
};

const MIC_NOT_FOUND_DIAGNOSIS: VoiceDiagnosis = {
  code: "MIC_NOT_FOUND",
  title: "No microphone found",
  steps: [
    "Plug in or enable a microphone",
    "Check OS privacy settings",
    "Open Settings to pick a device",
    "Or continue in chat",
  ],
};

export function diagnoseVoiceError(err: unknown): VoiceDiagnosis {
  const code =
    typeof err === "object" && err && "code" in err
      ? (String((err as { code: string }).code) as VoiceErrorCode)
      : "UNKNOWN";

  if (typeof window !== "undefined" && !window.isSecureContext && location.hostname !== "localhost") {
    return {
      code: "INSECURE_CONTEXT",
      title: "Voice needs a secure connection",
      steps: [
        "Open this lesson over HTTPS",
        "Or use localhost for local development",
        "Then tap Retry voice",
      ],
    };
  }

  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  if (name === "NotAllowedError" || code === "MIC_DENIED" || message.includes("permission")) {
    return {
      code: "MIC_DENIED",
      title: "Microphone blocked",
      steps: [
        "Open site settings for this page",
        "Set Microphone to Allow",
        "Tap Retry voice",
        "Or continue in chat",
      ],
    };
  }

  if (name === "NotFoundError" || code === "MIC_NOT_FOUND" || message.includes("not found")) {
    return MIC_NOT_FOUND_DIAGNOSIS;
  }

  if (code === "MIC_DISCONNECTED" || message.includes("disconnected")) {
    return {
      code: "MIC_DISCONNECTED",
      title: "Microphone disconnected",
      steps: ["Open Settings", "Choose another microphone", "Tap Retry voice"],
    };
  }

  if (code === "VOICE_CONNECT_TIMEOUT" || message.includes("timeout")) {
    return {
      code: "VOICE_CONNECT_TIMEOUT",
      title: "Voice service didn’t respond",
      steps: ["Tap Retry voice once", "If it fails again, continue in chat"],
    };
  }

  if (code === "VOICE_NETWORK_BLOCKED" || message.includes("ice") || message.includes("network")) {
    return {
      code: "VOICE_NETWORK_BLOCKED",
      title: "Network may block voice",
      steps: ["Try another network", "Disable strict VPN/firewall if possible", "Or continue in chat"],
    };
  }

  if (code === "VOICE_UNSUPPORTED") {
    return {
      code: "VOICE_UNSUPPORTED",
      title: "This browser doesn’t support voice here",
      steps: ["Try Chrome or Edge", "Or continue in chat"],
    };
  }

  return {
    code: code === "UNKNOWN" ? "VOICE_SESSION_FAILED" : code,
    title: "Couldn’t start voice",
    steps: [
      "Check speech API keys (Deepgram / ElevenLabs)",
      "Tap Retry voice",
      "Open Settings to check your mic",
      "Or continue in chat",
    ],
  };
}

export async function probeMicrophone(): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error("Unsupported"), { code: "VOICE_UNSUPPORTED" });
  }
  return navigator.mediaDevices.getUserMedia({ audio: true });
}

/** Open then immediately release the mic — used only as an access / presence check. */
export async function probeMicrophoneAccess(
  probe: () => Promise<MediaStream> = probeMicrophone,
): Promise<void> {
  const stream = await probe();
  stream.getTracks().forEach((track) => track.stop());
}

/**
 * Ensure at least one audio input is enumerable.
 * Empty list → probe to distinguish MIC_DENIED vs MIC_NOT_FOUND, then re-list.
 */
export async function ensureAudioInputsAvailable(
  listInputs: () => Promise<MediaDeviceInfoLike[]>,
  probe: () => Promise<MediaStream> = probeMicrophone,
): Promise<MediaDeviceInfoLike[]> {
  let inputs = await listInputs();
  if (inputs.length > 0) return inputs;

  try {
    await probeMicrophoneAccess(probe);
  } catch (err) {
    const diagnosed = diagnoseVoiceError(err);
    throw Object.assign(err instanceof Error ? err : new Error(String(err)), {
      code: diagnosed.code,
    });
  }

  inputs = await listInputs();
  if (inputs.length > 0) return inputs;

  throw Object.assign(new Error("No microphone found"), { code: "MIC_NOT_FOUND" as VoiceErrorCode });
}
