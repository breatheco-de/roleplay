import type { ChatMessage } from "@breatheco-de/roleplay-core";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/** Non-streaming OpenRouter completion; returns raw assistant text. */
export async function completeOpenRouterJson(input: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
}): Promise<string> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://4geeks.com",
      "X-Title": "4Geeks Roleplay Embed",
    },
    body: JSON.stringify({
      model: input.model,
      messages: input.messages,
      stream: false,
      temperature: input.temperature ?? 0.3,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      detail.slice(0, 400) || `OpenRouter request failed (${res.status})`,
    );
  }

  const body = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = body.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("OpenRouter returned empty content");
  return text;
}

export function parseJsonObject<T>(raw: string): T {
  const trimmed = raw.trim();
  const fence = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const body = fence?.[1]?.trim() ?? trimmed;
  return JSON.parse(body) as T;
}
