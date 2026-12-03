import { NextResponse } from "next/server";
import {
  stubPartialForCheckpoint,
  type RoleplayPackage,
  type SessionMode,
  type TranscriptLine,
} from "@breatheco-de/roleplay-core";
import type { ByokVendorsPayload } from "../../../lib/speechProviders";
import { runFinalScorePipeline } from "../../../lib/scoreFinal";

const NDJSON_HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-cache",
} as const;

function ndjsonLine(obj: unknown): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(obj)}\n`);
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    mode?: "partial" | "final";
    checkpointId?: string;
    package?: RoleplayPackage;
    transcript?: TranscriptLine[];
    sessionMode?: SessionMode;
    hintsShown?: string[];
    locale?: string;
    vendors?: ByokVendorsPayload;
  };

  const pkg = body.package;
  if (!pkg?.rubric) {
    return NextResponse.json({ error: "package.rubric required" }, { status: 400 });
  }

  if (body.mode === "partial" && body.checkpointId) {
    const partial = stubPartialForCheckpoint(pkg.rubric, body.checkpointId);
    return NextResponse.json({ type: "rubric:partial", result: partial });
  }

  const openrouterKey =
    process.env.OPENROUTER_API_KEY?.trim() ||
    body.vendors?.openrouter?.apiKey?.trim() ||
    undefined;
  const openrouterModel =
    process.env.OPENROUTER_MODEL?.trim() ||
    body.vendors?.openrouter?.model?.trim() ||
    "openai/gpt-4o-mini";
  const jevModel =
    process.env.OPENROUTER_JEV_MODEL?.trim() || "~typesafe/jev-latest";

  if (!openrouterKey) {
    return NextResponse.json(
      { error: "OPENROUTER_API_KEY required for final scoring (Jev + prose)" },
      { status: 503 },
    );
  }

  const transcript = Array.isArray(body.transcript) ? body.transcript : [];
  const sessionMode = body.sessionMode === "assessment" ? "assessment" : "practice";
  const hintsShown = Array.isArray(body.hintsShown) ? body.hintsShown : [];

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const result = await runFinalScorePipeline({
          pkg,
          transcript,
          mode: sessionMode,
          hintsShown,
          locale: body.locale,
          openrouterApiKey: openrouterKey,
          openrouterModel,
          jevModel,
          onCriterion: (criterion) => {
            controller.enqueue(ndjsonLine({ type: "rubric:criterion", criterion }));
          },
        });
        controller.enqueue(ndjsonLine({ type: "rubric:final", result }));
        controller.close();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Scoring failed";
        console.error("[api/score]", message);
        controller.enqueue(ndjsonLine({ type: "error", error: message }));
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: NDJSON_HEADERS });
}
