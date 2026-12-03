import { NextResponse } from "next/server";
import {
  providerKeyPresent,
  resolveSpeechProvider,
  type SpeechProvider,
} from "../../../../lib/speechProviders";

/**
 * Preflight (4a): confirm configured STT/TTS API keys exist before entering the live call.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const stt = resolveSpeechProvider(url.searchParams.get("stt"), process.env.STT_PROVIDER, "deepgram");
  const tts = resolveSpeechProvider(url.searchParams.get("tts"), process.env.TTS_PROVIDER, "elevenlabs");

  const missing: SpeechProvider[] = [];
  if (!providerKeyPresent(stt)) missing.push(stt);
  if (!providerKeyPresent(tts) && !missing.includes(tts)) missing.push(tts);

  if (missing.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        stt,
        tts,
        missing,
        code: "VOICE_SESSION_FAILED",
        error: `Missing API keys for: ${missing.join(", ")}`,
      },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, stt, tts });
}
