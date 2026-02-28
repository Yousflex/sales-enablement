import kbJson from "../data/knowledgeBase.json";
import type {
  Condition,
  DealBrief,
  IcpArchetype,
  KnowledgeBase,
  ProspectAnswers,
  Slide,
  SlideRule
} from "./types";

// Load static knowledge base from JSON
export const knowledgeBase = kbJson as KnowledgeBase;

export function evaluateCondition(
  answers: ProspectAnswers,
  condition: Condition
): boolean {
  const value = (answers as any)[condition.field];
  const target = condition.value;

  switch (condition.operator) {
    case "equals":
      return value === target;
    case "in":
      return Array.isArray(target) ? target.includes(value) : false;
    case "includes":
      return Array.isArray(value) ? value.includes(target) : false;
    case "overlaps":
      return Array.isArray(value) && Array.isArray(target)
        ? value.some((v) => (target as string[]).includes(v))
        : false;
    default:
      return false;
  }
}

export function ruleApplies(
  answers: ProspectAnswers,
  rule: SlideRule
): { mandatory: boolean; recommended: boolean; avoided: boolean } {
  const mandatory =
    rule.mandatoryIf.length > 0 &&
    rule.mandatoryIf.every((c) => evaluateCondition(answers, c));

  const avoided =
    rule.avoidIf.length > 0 &&
    rule.avoidIf.some((c) => evaluateCondition(answers, c));

  const recommended =
    !mandatory &&
    !avoided &&
    (rule.recommendedIf.length === 0 ||
      rule.recommendedIf.every((c) => evaluateCondition(answers, c)));

  return { mandatory, recommended, avoided };
}

export function scoreSlides(
  answers: ProspectAnswers,
  kb: KnowledgeBase = knowledgeBase
): {
  slide: Slide;
  score: number;
  why: string[];
}[] {
  const results: { slide: Slide; score: number; why: string[] }[] = [];

  for (const slide of kb.slides) {
    let score = 0;
    const why: string[] = [];

    // Slide-level bestFor / avoidIf conditions
    const bestForMatch =
      slide.bestFor.length === 0 ||
      slide.bestFor.every((c) => evaluateCondition(answers, c));
    const avoidMatch =
      slide.avoidIf.length > 0 &&
      slide.avoidIf.some((c) => evaluateCondition(answers, c));

    if (avoidMatch) {
      continue;
    }

    if (bestForMatch && slide.bestFor.length > 0) {
      score += 20;
      why.push("Matches slide-level best_for conditions.");
    }

    // Rule-based scoring
    const relatedRules = kb.slideRules.filter(
      (r) => r.slideId === slide.id
    );

    for (const rule of relatedRules) {
      const { mandatory, recommended, avoided } = ruleApplies(answers, rule);
      if (avoided) {
        score = 0;
        why.push(`Avoided due to rule: ${rule.name}.`);
        break;
      }
      if (mandatory) {
        score += rule.baseScore + 50;
        why.push(`Mandatory because: ${rule.description}`);
      } else if (recommended) {
        score += rule.baseScore;
        why.push(`Recommended because: ${rule.description}`);
      }
    }

    if (score > 0 || relatedRules.length === 0 || bestForMatch) {
      results.push({ slide, score, why });
    }
  }

  return results
    .sort((a, b) => b.score - a.score)
    .filter((item) => item.score > 0 || item.why.length > 0);
}

export function findClosestIcp(
  answers: ProspectAnswers,
  kb: KnowledgeBase = knowledgeBase
): IcpArchetype | null {
  if (answers.icpId) {
    return kb.icpArchetypes.find((i) => i.id === answers.icpId) ?? null;
  }

  // Simple heuristic: match by overlap on typical pains / triggers
  let best: { icp: IcpArchetype; score: number } | null = null;
  for (const icp of kb.icpArchetypes) {
    let score = 0;
    if (
      answers.primaryPainPoints.length &&
      icp.typicalPains.some((p) => answers.primaryPainPoints.includes(p))
    ) {
      score += 2;
    }
    if (
      answers.buyingTrigger &&
      icp.buyingTriggers.includes(answers.buyingTrigger)
    ) {
      score += 2;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { icp, score };
    }
  }
  return best?.icp ?? null;
}

export function findClosestCompetitor(
  answers: ProspectAnswers,
  kb: KnowledgeBase = knowledgeBase
) {
  if (answers.currentSolutionCompetitorId) {
    return kb.competitors.find(
      (c) => c.id === answers.currentSolutionCompetitorId
    ) ?? null;
  }
  if (!answers.segmentId) return null;
  // Fallback: first competitor overlapping segment
  return (
    kb.competitors.find((c) => c.segmentOverlap.includes(answers.segmentId!)) ??
    null
  );
}

export function buildDealBrief(
  answers: ProspectAnswers,
  kb: KnowledgeBase = knowledgeBase
): DealBrief {
  const insufficiencies: string[] = [];

  if (!answers.segmentId) insufficiencies.push("Missing market segment.");
  if (!answers.primaryPainPoints.length)
    insufficiencies.push("Missing primary pains.");
  if (!answers.dealUrgency) insufficiencies.push("Missing deal urgency.");

  const icp = findClosestIcp(answers, kb);
  const competitor = findClosestCompetitor(answers, kb);

  const qualificationSummary = [
    answers.companyName || "Unnamed prospect",
    answers.segmentId &&
      `Segment: ${
        kb.segments.find((s) => s.id === answers.segmentId)?.name ??
        answers.segmentId
      }`,
    answers.primaryPainPoints.length &&
      `Pains: ${answers.primaryPainPoints.join(", ")}.`,
    answers.dealUrgency && `Urgency: ${answers.dealUrgency}.`
  ]
    .filter(Boolean)
    .join(" | ");

  const prospectFraming =
    icp && answers.segmentId
      ? `Treat this as a ${icp.name.toLowerCase()} in ${
          kb.segments.find((s) => s.id === answers.segmentId)?.name ??
          answers.segmentId
        }. Emphasize pains like ${icp.typicalPains.join(", ")}.`
      : "Insufficient info to confidently pick an ICP archetype.";

  const closestComparisonExplanationParts: string[] = [];
  if (competitor) {
    closestComparisonExplanationParts.push(
      `Closest comparison: ${competitor.name}.`
    );
  } else {
    closestComparisonExplanationParts.push(
      "No clear competitor identified from answers."
    );
  }
  if (icp) {
    closestComparisonExplanationParts.push(
      `Archetype signals: ${icp.firmographicSignals.join(", ")}.`
    );
  }

  const scoredSlides = scoreSlides(answers, kb);

  // Simple deterministic narrative beats: pick 3-6 based on sections
  const sectionsOrder: Slide["section"][] = [
    "intro",
    "problem-framing",
    "solution-overview",
    "product-deep-dive",
    "proof",
    "next-steps"
  ];
  const narrativeBeats: string[] = [];
  for (const section of sectionsOrder) {
    const topInSection = scoredSlides.find(
      (s) => s.slide.section === section
    );
    if (topInSection) {
      narrativeBeats.push(
        `${section}: ${topInSection.slide.title} — ${topInSection.slide.defaultTalkTrack}`
      );
    }
  }

  const slideAdjustments = scoredSlides.map((s) => {
    const notes: string[] = [];
    if (s.slide.tweakTemplates.emphasis) {
      notes.push(`Emphasize: ${s.slide.tweakTemplates.emphasis}`);
    }
    if (s.slide.tweakTemplates.swapProofPoints) {
      notes.push(`Swap proof points: ${s.slide.tweakTemplates.swapProofPoints}`);
    }
    if (s.slide.tweakTemplates.editCopy) {
      notes.push(`Edit copy: ${s.slide.tweakTemplates.editCopy}`);
    }
    return {
      slideId: s.slide.id,
      notes
    };
  });

  return {
    qualificationSummary,
    prospectFraming,
    closestComparison: {
      competitor,
      icp,
      explanation: closestComparisonExplanationParts.join(" ")
    },
    narrativeBeats,
    slidePlan: scoredSlides,
    slideAdjustments,
    insufficiencies
  };
}
