import { describe, expect, it } from "vitest";
import {
  buildConversationCsv,
  buildConversationJson,
  conversationDownloadFilename,
} from "./downloadConversation.js";

describe("downloadConversation", () => {
  const transcript = [
    { id: "1", role: "npc" as const, text: "Hello, learner.", at: 1_700_000_000_000 },
    { id: "2", role: "learner" as const, text: 'Said "hi", then more.', at: 1_700_000_001_000 },
  ];

  it("builds JSON with meta, transcript, and result", () => {
    const json = buildConversationJson(
      {
        sessionId: "s1",
        attemptId: "a1",
        packageId: "pkg-demo",
        mode: "practice",
        format: "chat",
      },
      transcript,
      {
        overall: 4,
        passed: true,
        criteria: [
          {
            criterionId: "c1",
            score: 4,
            evidenceIds: [],
            evidenceQuotes: [],
            rationale: "Clear close",
          },
        ],
        partials: [],
        summary: "Solid attempt",
        strengths: ["Close"],
        tryNext: "Quantify impact",
        hintsEnabled: false,
        hintsUsed: false,
        hintsShown: [],
      },
    );
    const parsed = JSON.parse(json) as {
      sessionId: string;
      transcript: typeof transcript;
      result: { overall: number };
      exportedAt: string;
    };
    expect(parsed.sessionId).toBe("s1");
    expect(parsed.transcript).toHaveLength(2);
    expect(parsed.result.overall).toBe(4);
    expect(parsed.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("escapes CSV cells with quotes and commas", () => {
    const csv = buildConversationCsv(transcript);
    expect(csv.startsWith("at,role,text\n")).toBe(true);
    expect(csv).toContain("npc");
    expect(csv).toContain('"Said ""hi"", then more."');
  });

  it("builds a safe filename", () => {
    const name = conversationDownloadFilename("My Package / v1", "json");
    expect(name).toMatch(/^My-Package-v1-conversation-.+\.json$/);
  });
});
