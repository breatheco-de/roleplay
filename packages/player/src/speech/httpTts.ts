import type { TextToSpeechPort } from "@breatheco-de/roleplay-core";
import type { ByokVendors } from "../vendors/byokStore.js";
import { vendorsForRequest } from "../vendors/byokStore.js";

export class HttpTextToSpeech implements TextToSpeechPort {
  private getVendors: (() => ByokVendors) | undefined;
  private language: "en" | "es" = "en";

  constructor(
    private readonly apiBaseUrl: string,
    private readonly path = "/api/tts",
    private readonly token?: string,
    private readonly provider: "deepgram" | "elevenlabs" = "elevenlabs",
    private readonly voiceId?: string,
    getVendors?: () => ByokVendors,
  ) {
    this.getVendors = getVendors;
  }

  setGetVendors(getVendors: () => ByokVendors): void {
    this.getVendors = getVendors;
  }

  setLanguage(language: "en" | "es"): void {
    this.language = language;
  }

  async synthesize(text: string): Promise<ArrayBuffer> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const vendors = vendorsForRequest(this.getVendors?.() ?? {});
    const res = await fetch(`${this.apiBaseUrl}${this.path}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text,
        provider: this.provider,
        voiceId: this.voiceId,
        language: this.language,
        ...(vendors ? { vendors } : {}),
      }),
    });
    if (!res.ok) {
      throw Object.assign(new Error(`TTS failed (${res.status})`), {
        code: "VOICE_SESSION_FAILED",
      });
    }
    return res.arrayBuffer();
  }
}
