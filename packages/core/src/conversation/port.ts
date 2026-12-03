export type SessionRef = {
  sessionId: string;
  attemptId: string;
  packageId: string;
};

export interface ConversationPort {
  connect(session: SessionRef): Promise<void>;
  disconnect(): void;
  submitLearnerTurn(input: { turnId: string; text: string }): Promise<void>;
}

export type ConversationHandlers = {
  onNpcStarted: (turnId: string) => void;
  onNpcToken: (turnId: string, delta: string) => void;
  onNpcCompleted: (turnId: string, text: string) => void | Promise<void>;
  onError: (message: string) => void;
};
