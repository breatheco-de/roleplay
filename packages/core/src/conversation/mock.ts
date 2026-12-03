import type { ConversationHandlers, ConversationPort, SessionRef } from "./port.js";

export class MockConversationAdapter implements ConversationPort {
  private handlers: ConversationHandlers | null = null;
  private connected = false;

  constructor(
    private readonly replyFactory: (text: string) => string = (text) =>
      `Thanks for sharing that. Tell me more about the impact of: "${text.slice(0, 80)}"`,
  ) {}

  setHandlers(handlers: ConversationHandlers): void {
    this.handlers = handlers;
  }

  async connect(_session: SessionRef): Promise<void> {
    this.connected = true;
  }

  disconnect(): void {
    this.connected = false;
  }

  async submitLearnerTurn(input: { turnId: string; text: string }): Promise<void> {
    if (!this.connected || !this.handlers) {
      throw new Error("MockConversationAdapter not connected");
    }
    const { turnId, text } = input;
    const reply = this.replyFactory(text);
    this.handlers.onNpcStarted(turnId);
    const chunkSize = 12;
    for (let i = 0; i < reply.length; i += chunkSize) {
      this.handlers.onNpcToken(turnId, reply.slice(i, i + chunkSize));
    }
    await Promise.resolve(this.handlers.onNpcCompleted(turnId, reply));
  }
}
