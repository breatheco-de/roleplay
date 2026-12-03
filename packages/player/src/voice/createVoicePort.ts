import type { RoleplayConfig, VoicePort } from "@breatheco-de/roleplay-core";
import { NoopVoiceAdapter } from "@breatheco-de/roleplay-core";
import { BrowserVoiceAdapter } from "./browser/BrowserVoiceAdapter.js";

export function createVoicePort(config: RoleplayConfig): VoicePort {
  if (config.voice.provider === "none") {
    return new NoopVoiceAdapter();
  }
  // browser (default) — always construct so format chooser can pick Voice
  return new BrowserVoiceAdapter();
}
