export type SegmentId = string;
export type IcpId = string;
export type CompetitorId = string;
export type ModuleId = string;
export type SlideId = string;
export type RuleId = string;

export type ProspectAnswers = {
  companyName: string;
  segmentId: SegmentId | null;
  icpId: IcpId | null;
  primaryPainPoints: string[];
  buyingTrigger: string | null;
  currentSolutionCompetitorId: CompetitorId | null;
  dealUrgency: "low" | "medium" | "high" | null;
  maturity: "greenfield" | "replacing-spreadsheet" | "replacing-vendor" | null;
  keyStakeholders: string[];
  integrationNeeds: string[];
  regulatoryConstraints: string[];
};

export type MarketSegment = {
  id: SegmentId;
  name: string;
  description: string;
  icpArchetypes: IcpId[];
};

export type IcpArchetype = {
  id: IcpId;
  name: string;
  segmentId: SegmentId;
  firmographicSignals: string[];
  typicalPains: string[];
  buyingTriggers: string[];
};

export type Competitor = {
  id: CompetitorId;
  name: string;
  segmentOverlap: SegmentId[];
  positioning: string;
  strengths: string[];
  weaknesses: string[];
};

export type ProofPoint = {
  id: string;
  title: string;
  description: string;
  segmentIds: SegmentId[];
  icpIds: IcpId[];
  modules: ModuleId[];
};

export type ProductModule = {
  id: ModuleId;
  name: string;
  description: string;
  differentiators: string[];
  proofPoints: ProofPoint[];
};

export type ConditionOperator = "equals" | "in" | "includes" | "overlaps";

export type AnswerFieldKey =
  | "segmentId"
  | "icpId"
  | "primaryPainPoints"
  | "buyingTrigger"
  | "currentSolutionCompetitorId"
  | "dealUrgency"
  | "maturity"
  | "keyStakeholders"
  | "integrationNeeds"
  | "regulatoryConstraints";

export type Condition = {
  field: AnswerFieldKey;
  operator: ConditionOperator;
  value: string | string[];
};

export type SlideCondition = Condition;

export type Slide = {
  id: SlideId;
  title: string;
  section:
    | "intro"
    | "problem-framing"
    | "solution-overview"
    | "product-deep-dive"
    | "proof"
    | "pricing"
    | "next-steps";
  tags: string[];
  bestFor: SlideCondition[];
  avoidIf: SlideCondition[];
  defaultTalkTrack: string;
  tweakTemplates: {
    emphasis?: string;
    swapProofPoints?: string;
    editCopy?: string;
  };
};

export type SlideRule = {
  id: RuleId;
  name: string;
  description: string;
  mandatoryIf: Condition[];
  recommendedIf: Condition[];
  avoidIf: Condition[];
  slideId: SlideId;
  baseScore: number;
};

export type KnowledgeBase = {
  segments: MarketSegment[];
  icpArchetypes: IcpArchetype[];
  competitors: Competitor[];
  productModules: ProductModule[];
  slides: Slide[];
  slideRules: SlideRule[];
};

export type DealBrief = {
  qualificationSummary: string;
  prospectFraming: string;
  closestComparison: {
    competitor: Competitor | null;
    icp: IcpArchetype | null;
    explanation: string;
  };
  narrativeBeats: string[];
  slidePlan: {
    slide: Slide;
    score: number;
    why: string[];
  }[];
  slideAdjustments: {
    slideId: SlideId;
    notes: string[];
  }[];
  insufficiencies: string[];
};
