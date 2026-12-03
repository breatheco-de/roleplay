import { NextResponse } from "next/server";
import {
  buildDebriefMessages,
  type DebriefChatTurn,
  type RoleplayPackage,
  type RubricResult,
  type SessionMode,
  type TranscriptLine,
} from "@breatheco-de/roleplay-core";
import type { ByokVendorsPayload } from "../../../lib/speechProviders";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    package?: RoleplayPackage;
    result?: RubricResult;
    transcript?: TranscriptLine[];
    sessionMode?: SessionMode;
    history?: DebriefChatTurn[];
    message?: string;
    locale?: string;
    vendors?: ByokVendorsPayload;
  };

  if (!body.package?.rubric || !body.result) {
    return NextResponse.json(
      { error: "package and result required" },
      { status: 400 },
    );
  }
  const message = body.message?.trim();
  if (!message) {
    return NextResponse.json({ error: "message required" }, { status: 400 });
  }

  const apiKey =
    process.env.OPENROUTER_API_KEY?.trim() ||
    body.vendors?.openrouter?.apiKey?.trim() ||
    undefined;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENROUTER_API_KEY required for debrief coach" },
      { status: 503 },
    );
  }

  const model =
    process.env.OPENROUTER_MODEL?.trim() ||
    body.vendors?.openrouter?.model?.trim() ||
    "openai/gpt-4o-mini";

  const messages = buildDebriefMessages({
    pkg: body.package,
    result: body.result,
    transcript: Array.isArray(body.transcript) ? body.transcript : [],
    mode: body.sessionMode === "assessment" ? "assessment" : "practice",
    history: body.history,
    learnerMessage: message,
    locale: body.locale,
  });

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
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
        stream: false,
        temperature: 0.4,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        { error: detail.slice(0, 400) || `OpenRouter failed (${res.status})` },
        { status: 502 },
      );
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return NextResponse.json({ error: "Empty coach reply" }, { status: 502 });
    }
    return NextResponse.json({ type: "debrief:reply", text: reply });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Debrief failed";
    console.error("[api/debrief]", msg);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
