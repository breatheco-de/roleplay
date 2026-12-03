import type { ChatMessage } from "./turnPrompt";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

function ndjsonLine(obj: unknown): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(obj)}\n`);
}

/** Stream an OpenRouter chat completion as player NDJSON token/done lines. */
export async function streamOpenRouterTurn(input: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
}): Promise<Response> {
  const { apiKey, model, messages } = input;

  const upstream = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://4geeks.com",
      "X-Title": "4Geeks Roleplay Embed",
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      temperature: 0.7,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    const message =
      detail.slice(0, 400) || `OpenRouter request failed (${upstream.status})`;
    return new Response(JSON.stringify({ error: message }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";
      let full = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n");
          buffer = parts.pop() ?? "";

          for (const raw of parts) {
            const line = raw.trim();
            if (!line || !line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const delta = parsed.choices?.[0]?.delta?.content;
              if (!delta) continue;
              full += delta;
              controller.enqueue(ndjsonLine({ type: "token", delta }));
            } catch {
              // skip malformed SSE chunks
            }
          }
        }

        const text = full.trim() || "…";
        controller.enqueue(ndjsonLine({ type: "done", text }));
        controller.close();
      } catch (err) {
        const message = err instanceof Error ? err.message : "OpenRouter stream failed";
        console.error("[openrouterTurn]", message);
        if (full.trim()) {
          controller.enqueue(ndjsonLine({ type: "done", text: full.trim() }));
          controller.close();
        } else {
          controller.error(err);
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
