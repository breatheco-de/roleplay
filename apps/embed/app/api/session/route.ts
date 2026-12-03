import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json({
    sessionId: body.sessionId ?? crypto.randomUUID(),
    attemptId: body.attemptId ?? crypto.randomUUID(),
    ok: true,
  });
}
