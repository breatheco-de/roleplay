import type {
  ConversationHandlers,
  ConversationPort,
  RoleplayPackage,
  SessionRef,
} from "@breatheco-de/roleplay-core";
import type { ByokVendors } from "../vendors/byokStore.js";
import { vendorsForRequest } from "../vendors/byokStore.js";

export class HttpStreamingConversationAdapter implements ConversationPort {
  private handlers: ConversationHandlers | null = null;
  private session: SessionRef | null = null;
  private transcript: Array<{ role: string; text: string }> = [];
  private getVendors: (() => ByokVendors) | undefined;
  private locale: "en" | "es" = "en";
  private localeJustChanged = false;

  constructor(
    private readonly apiBaseUrl: string,
    private readonly pkg: RoleplayPackage,
    private readonly token?: string,
    private readonly mode: "practice" | "assessment" = "practice",
    getVendors?: () => ByokVendors,
  ) {
    this.getVendors = getVendors;
  }

  setGetVendors(getVendors: () => ByokVendors): void {
    this.getVendors = getVendors;
  }

  setLocale(locale: "en" | "es", justChanged = false): void {
    this.locale = locale;
    this.localeJustChanged = justChanged;
  }

  setHandlers(handlers: ConversationHandlers): void {
    this.handlers = handlers;
  }

  setTranscript(messages: Array<{ role: string; text: string }>): void {
    this.transcript = messages;
  }

  async connect(session: SessionRef): Promise<void> {
    this.session = session;
  }

  disconnect(): void {
    this.session = null;
  }

  async submitLearnerTurn(input: { turnId: string; text: string }): Promise<void> {
    if (!this.session || !this.handlers) throw new Error("Conversation not connected");
    const { turnId, text } = input;
    this.transcript.push({ role: "learner", text });
    this.handlers.onNpcStarted(turnId);

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;

    const vendors = vendorsForRequest(this.getVendors?.() ?? {});

    const res = await fetch(`${this.apiBaseUrl}/api/turn`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        sessionId: this.session.sessionId,
        attemptId: this.session.attemptId,
        package: this.pkg,
        transcript: this.transcript,
        text,
        turnId,
        mode: this.mode,
        locale: this.locale,
        localeJustChanged: this.localeJustChanged,
        ...(vendors ? { vendors } : {}),
      }),
    });

    // Consume one-shot language-switch nudge after the next turn request.
    this.localeJustChanged = false;

    if (!res.ok || !res.body) {
      this.handlers.onError(`Turn failed (${res.status})`);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const msg = JSON.parse(trimmed) as { type: string; delta?: string; text?: string };
          if (msg.type === "token" && msg.delta) {
            full += msg.delta;
            this.handlers.onNpcToken(turnId, msg.delta);
          }
          if (msg.type === "done" && msg.text) {
            full = msg.text;
          }
        } catch {
          full += trimmed;
          this.handlers.onNpcToken(turnId, trimmed);
        }
      }
    }

    if (!full) full = "…";
    this.transcript.push({ role: "npc", text: full });
    this.handlers.onNpcCompleted(turnId, full);
  }
}
