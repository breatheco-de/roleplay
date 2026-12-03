export type SpeechProvider = "deepgram" | "elevenlabs";

export function resolveSpeechProvider(
  requested: unknown,
  envFallback: string | undefined,
  defaultProvider: SpeechProvider,
): SpeechProvider {
  const raw = typeof requested === "string" && requested.trim()
    ? requested.trim()
    : envFallback?.trim() || defaultProvider;
  if (raw === "deepgram" || raw === "elevenlabs") return raw;
  return defaultProvider;
}

export type ByokVendorsPayload = {
  openrouter?: { apiKey?: string; model?: string };
  deepgram?: { apiKey?: string };
  elevenlabs?: { apiKey?: string; voiceId?: string };
};

export function deepgramKey(override?: string): string | undefined {
  return override?.trim() || process.env.DEEPGRAM_API_KEY?.trim() || undefined;
}

export function elevenLabsKey(override?: string): string | undefined {
  return override?.trim() || process.env.ELEVENLABS_API_KEY?.trim() || undefined;
}

/** Premade Sarah — free-tier API safe. Legacy Rachel (`21m00Tcm…`) returns 402 paid_plan_required. */
export const ELEVENLABS_DEFAULT_VOICE = "EXAVITQu4vr4xnSDxMaL";

export function elevenLabsVoiceId(override?: string): string {
  return (
    override?.trim() ||
    process.env.ELEVENLABS_VOICE_ID?.trim() ||
    ELEVENLABS_DEFAULT_VOICE
  );
}

/** Env-only check (Settings status). Does not consider BYOK body overrides. */
export function providerKeyPresent(provider: SpeechProvider): boolean {
  if (provider === "deepgram") return Boolean(process.env.DEEPGRAM_API_KEY?.trim());
  return Boolean(process.env.ELEVENLABS_API_KEY?.trim());
}

export function resolveProviderKey(
  provider: SpeechProvider,
  vendors?: ByokVendorsPayload,
): string | undefined {
  if (provider === "deepgram") {
    return deepgramKey(vendors?.deepgram?.apiKey);
  }
  return elevenLabsKey(vendors?.elevenlabs?.apiKey);
}

export async function transcribeDeepgram(
  audio: Blob,
  apiKeyOverride?: string,
  language: "en" | "es" = "en",
): Promise<string> {
  const key = deepgramKey(apiKeyOverride);
  if (!key) throw Object.assign(new Error("DEEPGRAM_API_KEY missing"), { code: "VOICE_SESSION_FAILED" });

  const lang = language === "es" ? "es" : "en";
  const url =
    `https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&punctuate=true&language=${lang}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Token ${key}`,
      "Content-Type": audio.type || "audio/webm",
    },
    body: audio,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error(`Deepgram STT failed (${res.status}) ${detail}`), {
      code: "VOICE_SESSION_FAILED",
    });
  }
  const json = (await res.json()) as {
    results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string }> }> };
  };
  return json.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
}

export async function transcribeElevenLabs(audio: Blob, apiKeyOverride?: string): Promise<string> {
  const key = elevenLabsKey(apiKeyOverride);
  if (!key) throw Object.assign(new Error("ELEVENLABS_API_KEY missing"), { code: "VOICE_SESSION_FAILED" });

  const form = new FormData();
  form.append("file", audio, "audio.webm");
  form.append("model_id", "scribe_v1");

  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": key },
    body: form,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error(`ElevenLabs STT failed (${res.status}) ${detail}`), {
      code: "VOICE_SESSION_FAILED",
    });
  }
  const json = (await res.json()) as { text?: string };
  return json.text?.trim() ?? "";
}

/**
 * ElevenLabs free fallback for Spanish (Sarah multilingual). Prefer Deepgram `aura-2-*-es`
 * for native Spanish — EL Voice Library Spanish voices need a paid plan via API.
 */
export const ELEVENLABS_SPANISH_DEFAULT_VOICE = ELEVENLABS_DEFAULT_VOICE;

/** Upstream TTS response (stream body when available). Caller should not buffer unless needed. */
export type TtsUpstream = {
  body: ReadableStream<Uint8Array> | null;
  contentType: string;
};

export async function synthesizeDeepgram(
  text: string,
  apiKeyOverride?: string,
  language: "en" | "es" = "en",
): Promise<TtsUpstream> {
  const key = deepgramKey(apiKeyOverride);
  if (!key) throw Object.assign(new Error("DEEPGRAM_API_KEY missing"), { code: "VOICE_SESSION_FAILED" });

  // Helena is EN-only; Spanish uses Aura-2 Celeste (free Deepgram TTS, native es).
  const model = language === "es" ? "aura-2-celeste-es" : "aura-asteria-en";
  const res = await fetch(`https://api.deepgram.com/v1/speak?model=${model}`, {
    method: "POST",
    headers: {
      Authorization: `Token ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error(`Deepgram TTS failed (${res.status}) ${detail}`), {
      code: "VOICE_SESSION_FAILED",
    });
  }
  return {
    body: res.body,
    contentType: res.headers.get("content-type") || "audio/mpeg",
  };
}

export async function synthesizeElevenLabs(
  text: string,
  voiceId?: string,
  apiKeyOverride?: string,
  language: "en" | "es" = "en",
): Promise<TtsUpstream> {
  const key = elevenLabsKey(apiKeyOverride);
  if (!key) throw Object.assign(new Error("ELEVENLABS_API_KEY missing"), { code: "VOICE_SESSION_FAILED" });

  const id =
    voiceId?.trim() ||
    (language === "es" ? ELEVENLABS_SPANISH_DEFAULT_VOICE : undefined) ||
    elevenLabsVoiceId();
  // Stream endpoint lowers time-to-first-byte vs waiting for a full render.
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${id}/stream?optimize_streaming_latency=2`,
    {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_turbo_v2_5",
        ...(language === "es" ? { language_code: "es" } : {}),
      }),
    },
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error(`ElevenLabs TTS failed (${res.status}) ${detail}`), {
      code: "VOICE_SESSION_FAILED",
    });
  }
  return {
    body: res.body,
    contentType: res.headers.get("content-type") || "audio/mpeg",
  };
}
