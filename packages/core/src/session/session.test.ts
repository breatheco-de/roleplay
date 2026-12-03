import { describe, expect, it } from "vitest";
import { defineConfig } from "../config/schema.js";
import { mergeRubricPartials } from "../rubric/merge.js";
import { FakeVoiceAdapter } from "../voice/fake.js";
import {
  shouldRestoreSession,
  userIdsCompatibleForRestore,
  type PersistedSession,
} from "./persistence.js";
import { ScoringSkippedError, SessionController } from "./session.js";
import type { ScoreFinalFn } from "./scorePort.js";
import { validateRoleplayPackage, type RoleplayPackage } from "../package/schema.js";

const mockScoreFinal: ScoreFinalFn = async (input, progress) => {
  const criteria = input.pkg.rubric.criteria.map((c) => {
    const row = {
      criterionId: c.id,
      score: 5,
      evidenceIds: ["test"],
      evidenceQuotes: ["test quote"],
      levelDescription: c.levels[c.levels.length - 1]?.description,
      rationale: "Test rationale",
    };
    progress?.onCriterion?.(row);
    return row;
  });
  return mergeRubricPartials(input.pkg.rubric, [], criteria, {
    summary: "Strong attempt in tests.",
    strengths: ["Clear questions"],
    priorityCriterionId: criteria[0]?.criterionId,
    tryNext: "Ask one sharper follow-up.",
  });
};

const pkg: RoleplayPackage = {
  id: "spin-discovery",
  title: "SPIN Discovery",
  locale: "en",
  methodologySlug: "spin",
  methodologyVersion: "1.0.0",
  supportedModes: ["practice", "assessment"],
  scenario: {
    context: "Cold call to a VP Ops",
    goals: ["Uncover pain", "Book next step"],
    constraints: ["Do not pitch early"],
    timeLimitSec: 600,
  },
  characters: [
    {
      id: "buyer",
      name: "Alex Rivera",
      role: "VP Operations",
      persona: "Busy, skeptical, data-driven",
      hiddenFacts: ["Budget exists but unconfirmed", "Tried a competitor last year"],
    },
  ],
  checkpoints: [
    {
      id: "discovery",
      label: "Discovery",
      description: "Problem explored",
      criterionIds: ["problem"],
      hint: "Ask about a concrete operational miss before pitching.",
    },
  ],
  rubric: {
    scaleMin: 1,
    scaleMax: 5,
    criteria: [
      {
        id: "problem",
        name: "Problem questions",
        description: "Surfaces real pain",
        weight: 1,
        checkpointId: "discovery",
        levels: [
          { score: 1, description: "Weak" },
          { score: 3, description: "OK" },
          { score: 5, description: "Strong" },
        ],
      },
      {
        id: "next_step",
        name: "Next step",
        description: "Clear close",
        weight: 1,
        levels: [
          { score: 1, description: "Weak" },
          { score: 5, description: "Strong" },
        ],
      },
    ],
    passRule: { minOverall: 3 },
  },
  instructions: "Stay in character as Alex.",
  opening: {
    speaker: "npc",
    text: "Alex Rivera — I've got five minutes. What's this about?",
    learnerCue: "You're the AE. Open the call without pitching.",
  },
};

describe("SessionController", () => {
  it("emits ready and runs a mock turn with checkpoint partial", async () => {
    const events: string[] = [];
    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg,
      scoreFinal: mockScoreFinal,
    });
    controller.bus.onAny((e) => events.push(e.type));

    await controller.boot();
    expect(controller.phase).toBe("briefing");
    await controller.start();
    const afterOpen = controller.getTranscript();
    expect(afterOpen[0]?.role).toBe("npc");
    expect(afterOpen[0]?.text).toContain("five minutes");
    expect(events).toContain("turn:npc_completed");
    await controller.submitLearnerText("What challenges are slowing fulfillment?");
    expect(events).toContain("checkpoint:completed");
    expect(events).toContain("rubric:partial");

    const result = await controller.endConversation();
    expect(result.criteria.length).toBe(2);
    expect(result.hintsEnabled).toBe(true);
    expect(result.hintsUsed).toBe(false);
    expect(result.summary).toContain("Strong attempt");
    expect(events).toContain("rubric:criterion");
    expect(events).toContain("rubric:final");
    expect(events).toContain("hint:available");
    controller.acknowledge();
    expect(controller.phase).toBe("ended");
  });

  it("reveals checkpoint hints without changing scores", async () => {
    const events: string[] = [];
    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" }, ui: { showHints: true } }),
      pkg,
      scoreFinal: mockScoreFinal,
    });
    controller.bus.onAny((e) => events.push(e.type));
    await controller.boot();
    await controller.start();
    const available = controller.getAvailableHint();
    expect(available?.hintId).toBe("discovery");
    const shown = controller.revealHint();
    expect(shown?.text).toContain("operational miss");
    expect(events).toContain("hint:shown");
    expect(controller.isHintRevealed("discovery")).toBe(true);

    await controller.submitLearnerText("What is slowing fulfillment?");
    const result = await controller.endConversation();
    expect(result.hintsEnabled).toBe(true);
    expect(result.hintsUsed).toBe(true);
    expect(result.hintsShown).toEqual(["discovery"]);
  });

  it("persists collapsed hints across restore", async () => {
    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" }, ui: { showHints: true } }),
      pkg,
    });
    await controller.boot();
    await controller.start();
    expect(controller.revealHint()?.hintId).toBe("discovery");
    controller.collapseHint("discovery");
    expect(controller.isHintCollapsed("discovery")).toBe(true);

    const snapshot = controller.getSnapshot();
    expect(snapshot.collapsedHints).toEqual(["discovery"]);
    expect(snapshot.shownHints).toEqual(["discovery"]);

    const restored = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" }, ui: { showHints: true } }),
      pkg,
      restore: snapshot,
    });
    await restored.boot();
    expect(restored.isHintRevealed("discovery")).toBe(true);
    expect(restored.isHintCollapsed("discovery")).toBe(true);

    expect(restored.revealHint()?.hintId).toBe("discovery");
    expect(restored.isHintCollapsed("discovery")).toBe(false);
  });

  it("hides hints when showHints is false", async () => {
    const controller = new SessionController({
      config: defineConfig({ format: "chat", ui: { showHints: false } }),
      pkg,
      scoreFinal: mockScoreFinal,
    });
    await controller.boot();
    await controller.start();
    expect(controller.getAvailableHint()).toBeNull();
    expect(controller.revealHint()).toBeNull();
    await controller.submitLearnerText("What is slowing fulfillment?");
    const result = await controller.endConversation();
    expect(result.hintsEnabled).toBe(false);
    expect(result.hintsUsed).toBe(false);
  });

  it("fails grading when scoreFinal is missing", async () => {
    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg,
    });
    await controller.boot();
    await controller.start();
    await controller.submitLearnerText("What challenges are slowing fulfillment?");
    await expect(controller.endConversation()).rejects.toThrow(/scoreFinal/);
  });

  it("skips grading when no checkpoint is completed", async () => {
    let scoreCalls = 0;
    const trackingScore: ScoreFinalFn = async (input, progress) => {
      scoreCalls += 1;
      return mockScoreFinal(input, progress);
    };
    const events: string[] = [];
    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg,
      scoreFinal: trackingScore,
    });
    controller.bus.onAny((e) => events.push(e.type));
    await controller.boot();
    await controller.start();
    expect(controller.hasGradableProgress()).toBe(false);
    await expect(controller.endConversation()).rejects.toBeInstanceOf(ScoringSkippedError);
    expect(scoreCalls).toBe(0);
    expect(events).toContain("rubric:skipped");
    expect(events).not.toContain("rubric:final");
    expect(controller.phase).toBe("ended");
  });

  it("grades after a checkpoint is completed", async () => {
    const events: string[] = [];
    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg,
      scoreFinal: mockScoreFinal,
    });
    controller.bus.onAny((e) => events.push(e.type));
    await controller.boot();
    await controller.start();
    await controller.submitLearnerText("What challenges are slowing fulfillment?");
    expect(controller.hasGradableProgress()).toBe(true);
    const result = await controller.endConversation();
    expect(result.summary).toContain("Strong attempt");
    expect(events).toContain("rubric:final");
    expect(events).not.toContain("rubric:skipped");
  });

  it("Fallback A: no checkpoints uses learner turn count", async () => {
    const noCkpt = validateRoleplayPackage({ ...pkg, checkpoints: [] });
    let scoreCalls = 0;
    const trackingScore: ScoreFinalFn = async (input, progress) => {
      scoreCalls += 1;
      return mockScoreFinal(input, progress);
    };

    const empty = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg: noCkpt,
      scoreFinal: trackingScore,
    });
    const emptyEvents: string[] = [];
    empty.bus.onAny((e) => emptyEvents.push(e.type));
    await empty.boot();
    await empty.start();
    expect(empty.hasGradableProgress()).toBe(false);
    await expect(empty.endConversation()).rejects.toBeInstanceOf(ScoringSkippedError);
    expect(scoreCalls).toBe(0);
    expect(emptyEvents).toContain("rubric:skipped");
    expect(empty.phase).toBe("ended");

    const withTurn = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg: noCkpt,
      scoreFinal: trackingScore,
    });
    await withTurn.boot();
    await withTurn.start();
    await withTurn.submitLearnerText("Hello — quick discovery question?");
    expect(withTurn.hasGradableProgress()).toBe(true);
    const result = await withTurn.endConversation();
    expect(scoreCalls).toBe(1);
    expect(result.summary).toContain("Strong attempt");
  });

  it("requires token for assessment", async () => {
    const controller = new SessionController({
      config: defineConfig({
        format: "chat",
        session: { mode: "assessment" },
        auth: { requireTokenForAssessment: true },
      }),
      pkg,
    });
    const errors: string[] = [];
    controller.bus.on("session:error", (e) => errors.push(e.code));
    await controller.boot();
    expect(errors).toContain("AUTH_REQUIRED");
    expect(controller.phase).toBe("ended");
  });

  it("allows assessment without token when requireTokenForAssessment is false", async () => {
    const controller = new SessionController({
      config: defineConfig({
        format: "chat",
        session: { mode: "assessment" },
        auth: { requireTokenForAssessment: false },
        ui: { showHints: false },
      }),
      pkg,
    });
    await controller.boot();
    expect(controller.phase).toBe("briefing");
  });

  it("fails boot when package does not support host mode", async () => {
    const practiceOnly = validateRoleplayPackage({
      ...pkg,
      supportedModes: ["practice"],
    });
    const controller = new SessionController({
      config: defineConfig({
        format: "chat",
        session: { mode: "assessment" },
        auth: { requireTokenForAssessment: false },
      }),
      pkg: practiceOnly,
    });
    const errors: string[] = [];
    controller.bus.on("session:error", (e) => errors.push(e.code));
    await controller.boot();
    expect(errors).toContain("MODE_UNSUPPORTED");
    expect(controller.phase).toBe("ended");
  });

  it("auto-ends assessment after max learner turns", async () => {
    const limited = validateRoleplayPackage({
      ...pkg,
      scenario: { ...pkg.scenario, maxLearnerTurns: 1, timeLimitSec: undefined },
    });
    const events: string[] = [];
    const controller = new SessionController({
      config: defineConfig({
        format: "chat",
        session: { mode: "assessment" },
        auth: { requireTokenForAssessment: false },
        ui: { showHints: false },
      }),
      pkg: limited,
      scoreFinal: mockScoreFinal,
    });
    controller.bus.onAny((e) => events.push(e.type));
    await controller.boot();
    await controller.start();
    await controller.submitLearnerText("What challenges are you seeing?");
    expect(events).toContain("session:auto_ended");
    expect(events).toContain("rubric:final");
    expect(controller.getSessionEndReason()).toBe("turns");
    expect(controller.phase).toBe("scored");
  });

  it("auto-ends when time limit is exceeded after NPC reply", async () => {
    let now = 1_000_000;
    const timed = validateRoleplayPackage({
      ...pkg,
      scenario: { ...pkg.scenario, timeLimitSec: 60, maxLearnerTurns: 99 },
    });
    const events: string[] = [];
    const controller = new SessionController({
      config: defineConfig({
        format: "chat",
        session: { mode: "practice" },
        ui: { showHints: false },
      }),
      pkg: timed,
      now: () => now,
      scoreFinal: mockScoreFinal,
    });
    controller.bus.onAny((e) => events.push(e.type));
    await controller.boot();
    await controller.start();
    now += 61_000;
    await controller.submitLearnerText("Quick check-in on overtime?");
    expect(events).toContain("session:auto_ended");
    expect(controller.getSessionEndReason()).toBe("time");
  });
});

describe("shouldRestoreSession", () => {
  const base: PersistedSession = {
    sessionId: "s1",
    attemptId: "a1",
    packageId: "spin-discovery",
    userId: "u1",
    mode: "practice",
    format: "chat",
    phase: "in_session",
    transcript: [],
    partials: [],
    completedCheckpoints: [],
    updatedAt: Date.now(),
  };

  it("restores practice mid-session", () => {
    expect(shouldRestoreSession(base, "practice")).toBe(true);
  });

  it("never restores assessment", () => {
    expect(shouldRestoreSession({ ...base, mode: "assessment" }, "assessment")).toBe(false);
    expect(shouldRestoreSession(base, "assessment")).toBe(false);
  });

  it("skips restore when signed-in user does not match snapshot", () => {
    expect(shouldRestoreSession(base, "practice", "u2")).toBe(false);
    expect(shouldRestoreSession({ ...base, userId: "anon-1" }, "practice", "42")).toBe(false);
  });

  it("restores when user ids match", () => {
    expect(shouldRestoreSession(base, "practice", "u1")).toBe(true);
  });

  it("allows anon-to-anon resume", () => {
    expect(userIdsCompatibleForRestore("anon-a", "anon-b")).toBe(true);
    expect(shouldRestoreSession({ ...base, userId: "anon-a" }, "practice", "anon-b")).toBe(
      true,
    );
  });
});

describe("SessionController restore reconnect", () => {
  it("connects conversation on boot when restoring in_session", async () => {
    const { MockConversationAdapter } = await import("../conversation/mock.js");
    const conversation = new MockConversationAdapter(() => "Got it.");
    conversation.setHandlers({
      onNpcStarted: () => undefined,
      onNpcToken: () => undefined,
      onNpcCompleted: (turnId, text) => {
        // mirror HttpStreaming wiring used by the player
        void turnId;
        void text;
      },
      onError: () => undefined,
    });

    const snapshot: PersistedSession = {
      sessionId: "s-restore",
      attemptId: "a-restore",
      packageId: pkg.id,
      userId: "u1",
      mode: "practice",
      format: "chat",
      phase: "in_session",
      transcript: [
        {
          id: "t1",
          role: "npc",
          text: "Alex Rivera — I've got five minutes. What's this about?",
          at: Date.now(),
        },
      ],
      partials: [],
      completedCheckpoints: [],
      updatedAt: Date.now(),
    };

    const controller = new SessionController({
      config: defineConfig({ format: "chat", session: { mode: "practice" } }),
      pkg,
      conversation,
      userId: "u1",
      restore: snapshot,
    });

    await controller.boot();
    expect(controller.phase).toBe("in_session");
    // Would throw "MockConversationAdapter not connected" without ensureConversationConnected
    await expect(controller.submitLearnerText("Who are you?")).resolves.toBeUndefined();
  });
});

describe("FakeVoiceAdapter", () => {
  it("supports mute and device switch", async () => {
    const voice = new FakeVoiceAdapter();
    await voice.connect({
      session: { sessionId: "s", attemptId: "a", packageId: "p" },
      provider: "fake",
      connection: {},
    });
    await voice.setMuted(true);
    expect(voice.muted).toBe(true);
    const inputs = await voice.listAudioInputs();
    expect(inputs.length).toBeGreaterThan(1);
    await voice.setAudioInput("headset-mic");
    expect(voice.audioInputId).toBe("headset-mic");
  });
});
