import type { RoleplayPackage } from "@breatheco-de/roleplay-core";
import { streamOpenRouterTurn } from "../../../lib/openrouterTurn";
import { buildTurnMessages, type TranscriptLine } from "../../../lib/turnPrompt";
import type { ByokVendorsPayload } from "../../../lib/speechProviders";

const NDJSON_HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-cache",
} as const;

function stubStream(learner: string, name: string): Response {
  const reply =
    learner.toLowerCase().includes("impact") || learner.toLowerCase().includes("cost")
      ? `Hmm. Overtime jumped about twelve percent after we missed SLAs. That's what keeps me up. What would fixing that change for us?`
      : learner.toLowerCase().includes("challenge") || learner.toLowerCase().includes("problem")
        ? `Fulfillment keeps slipping on peak days. We've thrown people at it and it's not sustainable.`
        : `I'm listening. Be specific—what exactly are you trying to understand about our operation?`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const prefix = `${name}: `;
      const full = prefix + reply;
      let i = 0;
      const chunk = 10;
      const tick = () => {
        if (i >= full.length) {
          controller.enqueue(encoder.encode(JSON.stringify({ type: "done", text: reply }) + "\n"));
          controller.close();
          return;
        }
        const delta = full.slice(i, i + chunk);
        i += chunk;
        controller.enqueue(encoder.encode(JSON.stringify({ type: "token", delta }) + "\n"));
        setTimeout(tick, 15);
      };
      tick();
    },
  });

  return new Response(stream, { headers: NDJSON_HEADERS });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    text?: string;
    package?: RoleplayPackage;
    turnId?: string;
    transcript?: TranscriptLine[];
    mode?: "practice" | "assessment";
    locale?: string;
    localeJustChanged?: boolean;
    vendors?: ByokVendorsPayload;
  };

  const learner = body.text ?? "";
  const pkg = body.package;
  const mode = body.mode === "assessment" ? "assessment" : "practice";
  const name = pkg?.characters?.[0]?.name ?? "Alex";
  const apiKey =
    process.env.OPENROUTER_API_KEY?.trim() ||
    body.vendors?.openrouter?.apiKey?.trim() ||
    undefined;

  if (!apiKey) {
    console.warn("[api/turn] OPENROUTER_API_KEY missing — using keyword stub");
    return stubStream(learner, name);
  }

  if (!pkg) {
    return new Response(JSON.stringify({ error: "package required for OpenRouter turns" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const model =
    process.env.OPENROUTER_MODEL?.trim() ||
    body.vendors?.openrouter?.model?.trim() ||
    "openai/gpt-4o-mini";
  const transcript = Array.isArray(body.transcript) ? body.transcript : [];
  const messages = buildTurnMessages({
    pkg,
    transcript,
    learnerText: learner,
    mode,
    locale: body.locale,
    localeJustChanged: Boolean(body.localeJustChanged),
  });

  try {
    return await streamOpenRouterTurn({ apiKey, model, messages });
  } catch (err) {
    const message = err instanceof Error ? err.message : "OpenRouter turn failed";
    console.error("[api/turn]", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
