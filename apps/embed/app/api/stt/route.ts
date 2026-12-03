import { NextResponse } from "next/server";
import {
  resolveSpeechProvider,
  transcribeDeepgram,
  transcribeElevenLabs,
  resolveProviderKey,
  type ByokVendorsPayload,
} from "../../../lib/speechProviders";

function parseVendors(raw: FormDataEntryValue | null): ByokVendorsPayload | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  try {
    return JSON.parse(raw) as ByokVendorsPayload;
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const providerField = form.get("provider");
    const languageField = form.get("language");
    const language =
      typeof languageField === "string" && languageField.trim().toLowerCase().startsWith("es")
        ? "es"
        : "en";
    const vendors = parseVendors(form.get("vendors"));
    const provider = resolveSpeechProvider(
      typeof providerField === "string" ? providerField : undefined,
      process.env.STT_PROVIDER,
      "deepgram",
    );

    const apiKey = resolveProviderKey(provider, vendors);
    if (!apiKey) {
      return NextResponse.json(
        { error: `${provider} API key missing`, code: "VOICE_SESSION_FAILED" },
        { status: 503 },
      );
    }

    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json({ error: "audio required", code: "VOICE_SESSION_FAILED" }, { status: 400 });
    }

    const text =
      provider === "elevenlabs"
        ? await transcribeElevenLabs(audio, apiKey)
        : await transcribeDeepgram(audio, apiKey, language);

    return NextResponse.json({ text, provider });
  } catch (err) {
    const message = err instanceof Error ? err.message : "STT failed";
    console.error("[api/stt]", message);
    return NextResponse.json(
      { error: message, code: "VOICE_SESSION_FAILED" },
      { status: 500 },
    );
  }
}
