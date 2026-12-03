import type { RubricResult, TranscriptMessage } from "@breatheco-de/roleplay-core";

export type ConversationExportMeta = {
  sessionId: string;
  attemptId: string;
  packageId: string;
  mode: "practice" | "assessment";
  format?: "chat" | "voice";
};

export type ConversationExportPayload = ConversationExportMeta & {
  exportedAt: string;
  transcript: TranscriptMessage[];
  result: RubricResult | null;
};

export type ConversationDownloadFormat = "json" | "csv";

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Build a JSON document for the conversation + optional rubric result. */
export function buildConversationJson(
  meta: ConversationExportMeta,
  transcript: TranscriptMessage[],
  result: RubricResult | null,
): string {
  const payload: ConversationExportPayload = {
    ...meta,
    exportedAt: new Date().toISOString(),
    transcript,
    result,
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}

/** Build a CSV of transcript turns (at ISO, role, text). */
export function buildConversationCsv(transcript: TranscriptMessage[]): string {
  const header = ["at", "role", "text"].join(",");
  const rows = transcript.map((m) =>
    [
      escapeCsvCell(new Date(m.at).toISOString()),
      escapeCsvCell(m.role),
      escapeCsvCell(m.text),
    ].join(","),
  );
  return `${[header, ...rows].join("\n")}\n`;
}

export function conversationDownloadFilename(
  packageId: string,
  format: ConversationDownloadFormat,
): string {
  const safe = packageId.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "roleplay";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${safe}-conversation-${stamp}.${format}`;
}

/** Trigger a browser file download from a string body. */
export function triggerBrowserDownload(filename: string, body: string, mime: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadConversation(
  format: ConversationDownloadFormat,
  meta: ConversationExportMeta,
  transcript: TranscriptMessage[],
  result: RubricResult | null,
): void {
  const filename = conversationDownloadFilename(meta.packageId, format);
  if (format === "json") {
    triggerBrowserDownload(
      filename,
      buildConversationJson(meta, transcript, result),
      "application/json;charset=utf-8",
    );
    return;
  }
  triggerBrowserDownload(filename, buildConversationCsv(transcript), "text/csv;charset=utf-8");
}
