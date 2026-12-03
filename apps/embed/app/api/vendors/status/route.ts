import { NextResponse } from "next/server";
import { providerKeyPresent } from "../../../../lib/speechProviders";

/**
 * Public vendor readiness flags for Settings BYOK UI (never returns secrets).
 */
export async function GET() {
  const openrouterKey = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const model =
    process.env.OPENROUTER_MODEL?.trim() || "openai/gpt-4o-mini";

  return NextResponse.json({
    openrouter: {
      configured: openrouterKey,
      model,
    },
    deepgram: {
      configured: providerKeyPresent("deepgram"),
    },
    elevenlabs: {
      configured: providerKeyPresent("elevenlabs"),
    },
  });
}
