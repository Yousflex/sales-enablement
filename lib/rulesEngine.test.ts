import { describe, it, expect } from "vitest";
import { buildDealBrief, evaluateCondition, knowledgeBase, scoreSlides } from "./rulesEngine";
import type { ProspectAnswers } from "./types";

const baseAnswers: ProspectAnswers = {
  companyName: "Acme SaaS",
  segmentId: "saas-midmarket",
  icpId: "revops-led",
  primaryPainPoints: ["inconsistent messaging across reps"],
  buyingTrigger: "new product launch",
  currentSolutionCompetitorId: "google-slides",
  dealUrgency: "high",
  maturity: "replacing-spreadsheet",
  keyStakeholders: ["Head of RevOps"],
  integrationNeeds: ["Salesforce"],
  regulatoryConstraints: []
};

describe("evaluateCondition", () => {
  it("handles equals", () => {
    expect(
      evaluateCondition(baseAnswers, {
        field: "icpId",
        operator: "equals",
        value: "revops-led"
      })
    ).toBe(true);
  });

  it("handles includes for array fields", () => {
    expect(
      evaluateCondition(baseAnswers, {
        field: "primaryPainPoints",
        operator: "includes",
        value: "inconsistent messaging across reps"
      })
    ).toBe(true);
  });

  it("handles in for scalar fields", () => {
    expect(
      evaluateCondition(baseAnswers, {
        field: "dealUrgency",
        operator: "in",
        value: ["medium", "high"]
      })
    ).toBe(true);
  });
});

describe("scoreSlides", () => {
  it("gives high score to mandatory intro slide", () => {
    const scored = scoreSlides(baseAnswers, knowledgeBase);
    const intro = scored.find((s) => s.slide.id === "intro-overview");
    expect(intro).toBeDefined();
    expect(intro?.score).toBeGreaterThan(80);
  });

  it("recommends pain slide when pain matches", () => {
    const scored = scoreSlides(baseAnswers, knowledgeBase);
    const painSlide = scored.find(
      (s) => s.slide.id === "problem-framing-inconsistent-messaging"
    );
    expect(painSlide).toBeDefined();
    expect(painSlide?.score).toBeGreaterThan(50);
  });
});

describe("buildDealBrief", () => {
  it("produces narrative beats and slide plan", () => {
    const brief = buildDealBrief(baseAnswers, knowledgeBase);
    expect(brief.narrativeBeats.length).toBeGreaterThan(0);
    expect(brief.slidePlan.length).toBeGreaterThan(0);
    expect(brief.insufficiencies.length).toBe(0);
  });

  it("reports insufficiencies when required fields missing", () => {
    const brief = buildDealBrief(
      {
        ...baseAnswers,
        segmentId: null,
        primaryPainPoints: [],
        dealUrgency: null
      },
      knowledgeBase
    );
    expect(brief.insufficiencies).toContain("Missing market segment.");
    expect(brief.insufficiencies).toContain("Missing primary pains.");
    expect(brief.insufficiencies).toContain("Missing deal urgency.");
  });
});

