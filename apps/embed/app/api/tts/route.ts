import {
  resolveSpeechProvider,
  synthesizeDeepgram,
  synthesizeElevenLabs,
  resolveProviderKey,
  elevenLabsVoiceId,
  type ByokVendorsPayload,
} from "../../../lib/speechProviders";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      text?: string;
      provider?: string;
      voiceId?: string;
      language?: string;
      vendors?: ByokVendorsPayload;
    };
    const text = body.text?.trim() ?? "";
    if (!text) {
      return Response.json({ error: "text required", code: "VOICE_SESSION_FAILED" }, { status: 400 });
    }

    const language =
      typeof body.language === "string" && body.language.trim().toLowerCase().startsWith("es")
        ? "es"
        : "en";
    // Spanish: prefer Deepgram Aura-2 *-es (native). ElevenLabs free tier has no Spanish
    // premade voices — library/community Spanish voices return 402 paid_plan_required.
    let provider = resolveSpeechProvider(body.provider, process.env.TTS_PROVIDER, "elevenlabs");
    let apiKey = resolveProviderKey(provider, body.vendors);
    if (language === "es" && provider === "deepgram" && !apiKey) {
      provider = "elevenlabs";
      apiKey = resolveProviderKey(provider, body.vendors);
    }
    if (!apiKey) {
      return Response.json(
        { error: `${provider} API key missing`, code: "VOICE_SESSION_FAILED" },
        { status: 503 },
      );
    }

    const voiceId =
      body.voiceId?.trim() ||
      body.vendors?.elevenlabs?.voiceId ||
      (provider === "elevenlabs" ? elevenLabsVoiceId() : undefined);

    const upstream =
      provider === "deepgram"
        ? await synthesizeDeepgram(text, apiKey, language)
        : await synthesizeElevenLabs(text, voiceId, apiKey, language);

    if (!upstream.body) {
      return Response.json({ error: "Empty TTS stream", code: "VOICE_SESSION_FAILED" }, { status: 502 });
    }

    // Proxy the provider stream so the client can start receiving audio sooner.
    return new Response(upstream.body, {
      headers: {
        "Content-Type": upstream.contentType,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS failed";
    console.error("[api/tts]", message);
    return Response.json({ error: message, code: "VOICE_SESSION_FAILED" }, { status: 500 });
  }
}
