import { describe, expect, it } from "vitest";
import { applySessionModeLocks, defineConfig, mergeRoleplayConfig } from "./schema.js";
import { applyMethodologyTemplate, type MethodologyTemplate } from "../methodology/schema.js";
import { parseRoleplayFenceAttrs } from "../package/fence.js";
import { mergeRubricPartials } from "../rubric/merge.js";

describe("defineConfig / merge", () => {
  it("applies defaults", () => {
    const cfg = defineConfig({});
    expect(cfg.protocolVersion).toBe(1);
    expect(cfg.ui.theme).toBe("dark");
    expect(cfg.ui.allowCamera).toBe(false);
    expect(cfg.ui.allowRetake).toBe(false);
    expect(cfg.session.mode).toBe("practice");
    expect(cfg.session.modeLocked).toBe(false);
    expect(cfg.locale).toBe("en");
    expect(cfg.localeLocked).toBe(false);
    expect(cfg.voice.provider).toBe("browser");
    expect(cfg.voice.stt.provider).toBe("deepgram");
    expect(cfg.voice.tts.provider).toBe("elevenlabs");
    expect(cfg.auth.requireLogin).toBe(true);
  });

  it("merges locale and localeLocked", () => {
    const cfg = mergeRoleplayConfig(
      { locale: "en" },
      { locale: "es", localeLocked: true },
    );
    expect(cfg.locale).toBe("es");
    expect(cfg.localeLocked).toBe(true);
  });

  it("merges layers with later winning", () => {
    const cfg = mergeRoleplayConfig(
      { apiBaseUrl: "https://a.example" },
      { format: "voice", apiBaseUrl: "https://b.example" },
      { auth: { token: "t1", userId: "u1" } },
    );
    expect(cfg.apiBaseUrl).toBe("https://b.example");
    expect(cfg.format).toBe("voice");
    expect(cfg.auth.token).toBe("t1");
  });
});

describe("applySessionModeLocks", () => {
  it("forces assessment UI locks and keeps token requirement", () => {
    const cfg = applySessionModeLocks(
      defineConfig({
        session: { mode: "assessment" },
        ui: { showHints: true, allowRetake: true },
        auth: { requireTokenForAssessment: true },
      }),
    );
    expect(cfg.ui.showHints).toBe(false);
    expect(cfg.ui.allowRetake).toBe(false);
    expect(cfg.auth.requireTokenForAssessment).toBe(true);
  });

  it("allows anonymous assessment on local host testing", () => {
    const cfg = applySessionModeLocks(
      defineConfig({
        session: { mode: "assessment" },
        auth: { requireTokenForAssessment: true },
      }),
      { isLocalHostTesting: true },
    );
    expect(cfg.auth.requireTokenForAssessment).toBe(false);
    expect(cfg.ui.showHints).toBe(false);
  });

  it("leaves practice UI unchanged", () => {
    const cfg = applySessionModeLocks(
      defineConfig({
        session: { mode: "practice" },
        ui: { showHints: true, allowRetake: true },
      }),
      { isLocalHostTesting: true },
    );
    expect(cfg.ui.showHints).toBe(true);
    expect(cfg.ui.allowRetake).toBe(true);
  });
});

describe("fence attrs", () => {
  it("parses learnpack fence attributes", () => {
    const attrs = parseRoleplayFenceAttrs({
      id: "spin-1",
      package: "./roleplay/spin-discovery.json",
      format: "chat",
      mode: "practice",
    });
    expect(attrs.id).toBe("spin-1");
  });
});

describe("applyMethodologyTemplate", () => {
  const template: MethodologyTemplate = {
    id: "spin",
    slug: "spin",
    name: "SPIN Selling",
    version: "1.0.0",
    skillDomain: "sales",
    rubricPreset: {
      scaleMin: 1,
      scaleMax: 5,
      criteria: [
        {
          id: "implication",
          name: "Implication",
          description: "Explores cost of inaction",
          weight: 1,
          checkpointId: "discovery",
          levels: [{ score: 5, description: "Strong" }],
        },
      ],
    },
    checkpointPresets: [
      {
        id: "discovery",
        label: "Discovery",
        description: "SPIN discovery complete",
        criterionIds: ["implication"],
      },
    ],
    promptHints: "Do not pitch before need-payoff.",
    hiddenFactPatterns: ["Budget exists"],
  };

  it("inlines methodology into a package", () => {
    const pkg = applyMethodologyTemplate(template, {
      id: "demo",
      title: "Demo",
    });
    expect(pkg.methodologySlug).toBe("spin");
    expect(pkg.rubric.criteria[0]?.id).toBe("implication");
    expect(pkg.instructions).toContain("need-payoff");
  });
});

describe("mergeRubricPartials", () => {
  it("merges checkpoint scores with final slice", () => {
    const rubric = {
      scaleMin: 1,
      scaleMax: 5,
      criteria: [
        {
          id: "a",
          name: "A",
          description: "",
          weight: 1,
          levels: [{ score: 1, description: "" }],
        },
        {
          id: "b",
          name: "B",
          description: "",
          weight: 1,
          levels: [{ score: 1, description: "" }],
        },
      ],
      passRule: { minOverall: 3 },
    };
    const result = mergeRubricPartials(
      rubric,
      [
        {
          checkpointId: "c1",
          at: 1,
          criteria: [{ criterionId: "a", score: 5, evidenceIds: [] }],
        },
      ],
      [{ criterionId: "b", score: 3, evidenceIds: [] }],
      {
        summary: "Solid merge",
        strengths: ["A"],
        priorityCriterionId: "b",
        tryNext: "Push B higher",
      },
    );
    expect(result.overall).toBe(4);
    expect(result.passed).toBe(true);
    expect(result.summary).toBe("Solid merge");
    expect(result.priorityCriterionId).toBe("b");
    expect(result.strengths).toEqual(["A"]);
  });
});
