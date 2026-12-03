import type { SpeechToTextPort } from "@breatheco-de/roleplay-core";
import type { ByokVendors } from "../vendors/byokStore.js";
import { vendorsForRequest } from "../vendors/byokStore.js";

export class HttpSpeechToText implements SpeechToTextPort {
  private getVendors: (() => ByokVendors) | undefined;
  private language: "en" | "es" = "en";

  constructor(
    private readonly apiBaseUrl: string,
    private readonly path = "/api/stt",
    private readonly token?: string,
    private readonly provider: "deepgram" | "elevenlabs" = "deepgram",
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

  async transcribe(input: Blob | ArrayBuffer): Promise<{ text: string }> {
    const blob = input instanceof Blob ? input : new Blob([input]);
    const headers: Record<string, string> = {};
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const form = new FormData();
    form.append("audio", blob, "audio.webm");
    form.append("provider", this.provider);
    form.append("language", this.language);
    const vendors = vendorsForRequest(this.getVendors?.() ?? {});
    if (vendors) form.append("vendors", JSON.stringify(vendors));
    const res = await fetch(`${this.apiBaseUrl}${this.path}`, {
      method: "POST",
      headers,
      body: form,
    });
    if (!res.ok) {
      throw Object.assign(new Error(`STT failed (${res.status})`), {
        code: "VOICE_SESSION_FAILED",
      });
    }
    return (await res.json()) as { text: string };
  }
}
