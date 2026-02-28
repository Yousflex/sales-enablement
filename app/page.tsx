"use client";

import { useMemo, useState } from "react";
import kbJson from "@/data/knowledgeBase.json";
import questionsJson from "@/data/questions.json";
import { buildDealBrief, knowledgeBase } from "@/lib/rulesEngine";
import type { ProspectAnswers } from "@/lib/types";

type QuestionConfig = {
  id: string;
  label: string;
  type: "text" | "select" | "multi-select";
  answerField: keyof ProspectAnswers;
  options?: string[];
  optionsFrom?: "segments" | "icps" | "competitors";
  optional?: boolean;
};

type StepConfig = {
  id: string;
  step: number;
  label: string;
  questions: QuestionConfig[];
};

const steps = questionsJson as StepConfig[];

const initialAnswers: ProspectAnswers = {
  companyName: "",
  segmentId: null,
  icpId: null,
  primaryPainPoints: [],
  buyingTrigger: null,
  currentSolutionCompetitorId: null,
  dealUrgency: null,
  maturity: null,
  keyStakeholders: [],
  integrationNeeds: [],
  regulatoryConstraints: []
};

export default function HomePage() {
  const [answers, setAnswers] = useState<ProspectAnswers>(initialAnswers);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [kbText, setKbText] = useState(
    JSON.stringify(kbJson, null, 2)
  );

  const brief = useMemo(() => buildDealBrief(answers, knowledgeBase), [answers]);

  const markdownBrief = useMemo(() => {
    const lines: string[] = [];
    lines.push(`# Deal Brief: ${answers.companyName || "Unnamed prospect"}`);
    lines.push("");
    lines.push(`## A. Qualification summary`);
    lines.push(brief.qualificationSummary || "_No summary available_");
    lines.push("");
    lines.push(`## B. Prospect framing`);
    lines.push(brief.prospectFraming || "_No framing available_");
    lines.push("");
    lines.push(`## C. Closest comparison`);
    lines.push(
      brief.closestComparison.competitor
        ? `Closest competitor: ${brief.closestComparison.competitor.name}.`
        : "No clear competitor identified."
    );
    lines.push(
      brief.closestComparison.icp
        ? `ICP archetype: ${brief.closestComparison.icp.name}.`
        : "No clear ICP archetype identified."
    );
    if (brief.closestComparison.explanation) {
      lines.push("");
      lines.push(brief.closestComparison.explanation);
    }
    lines.push("");
    lines.push(`## D. Recommended narrative (3–6 beats)`);
    if (brief.narrativeBeats.length) {
      brief.narrativeBeats.forEach((beat, i) => {
        lines.push(`${i + 1}. ${beat}`);
      });
    } else {
      lines.push("_No narrative beats available_");
    }
    lines.push("");
    lines.push(`## E. Slide plan`);
    if (brief.slidePlan.length) {
      brief.slidePlan.forEach((item, i) => {
        lines.push(
          `${i + 1}. ${item.slide.title} (${item.slide.section}) — score ${item.score}`
        );
        if (item.why.length) {
          lines.push(`   - Why: ${item.why.join(" ")} `);
        }
      });
    } else {
      lines.push("_No slide plan available_");
    }
    lines.push("");
    lines.push(`## F. Slide adjustments`);
    if (brief.slideAdjustments.length) {
      brief.slideAdjustments.forEach((adj) => {
        const slide = brief.slidePlan.find((s) => s.slide.id === adj.slideId)?.slide;
        lines.push(`- ${slide?.title ?? adj.slideId}:`);
        adj.notes.forEach((n) => lines.push(`  - ${n}`));
      });
    } else {
      lines.push("_No slide adjustments available_");
    }
    lines.push("");
    if (brief.insufficiencies.length) {
      lines.push(`## Insufficient info`);
      brief.insufficiencies.forEach((i) => lines.push(`- ${i}`));
    }
    return lines.join("\n");
  }, [answers.companyName, brief]);

  const handleAnswerChange = (
    field: keyof ProspectAnswers,
    value: string | string[] | null
  ) => {
    setAnswers((prev) => ({
      ...prev,
      [field]: value
    }));
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownBrief);
      // No toast for MVP; keep simple
    } catch {
      // swallow
    }
  };

  const renderQuestionControl = (q: QuestionConfig) => {
    const value = answers[q.answerField] as any;

    if (q.type === "text") {
      return (
        <input
          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
          value={value ?? ""}
          onChange={(e) => handleAnswerChange(q.answerField, e.target.value)}
        />
      );
    }

    if (q.type === "select") {
      let options: { value: string; label: string }[] = [];
      if (q.optionsFrom === "segments") {
        options = knowledgeBase.segments.map((s) => ({
          value: s.id,
          label: s.name
        }));
      } else if (q.optionsFrom === "icps") {
        options = knowledgeBase.icpArchetypes.map((i) => ({
          value: i.id,
          label: i.name
        }));
      } else if (q.optionsFrom === "competitors") {
        options = knowledgeBase.competitors.map((c) => ({
          value: c.id,
          label: c.name
        }));
      } else if (q.options) {
        options = q.options.map((o) => ({ value: o, label: o }));
      }
      return (
        <select
          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
          value={value ?? ""}
          onChange={(e) =>
            handleAnswerChange(
              q.answerField,
              e.target.value === "" ? null : e.target.value
            )
          }
        >
          <option value="">{q.optional ? "Skip" : "Select..."}</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    if (q.type === "multi-select") {
      const options = (q.options ?? []).map((o) => ({ value: o, label: o }));
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="space-y-1">
          {options.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 text-sm text-slate-200"
            >
              <input
                type="checkbox"
                className="h-3 w-3 rounded border-slate-700 bg-slate-900"
                checked={selected.includes(opt.value)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...selected, opt.value]
                    : selected.filter((v: string) => v !== opt.value);
                  handleAnswerChange(q.answerField, next);
                }}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      );
    }

    return null;
  };

  const minRequiredFields: (keyof ProspectAnswers)[] = [
    "segmentId",
    "primaryPainPoints",
    "dealUrgency"
  ];
  const missingRequired = minRequiredFields.filter((f) => {
    const v = answers[f] as any;
    if (Array.isArray(v)) return v.length === 0;
    return v === null || v === "";
  });

  return (
    <div className="flex h-full flex-col gap-4 lg:flex-row">
      <div className="flex w-full flex-col gap-4 lg:w-[45%]">
        <section className="rounded border border-slate-800 bg-slate-950/60 p-3">
          <h2 className="mb-2 text-sm font-semibold text-slate-100">
            Guided qualification
          </h2>
          <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
            {steps.map((s) => (
              <button
                key={s.id}
                className={`rounded px-2 py-1 ${
                  activeStep === s.step
                    ? "bg-slate-100 text-slate-900"
                    : "bg-slate-800 text-slate-200"
                }`}
                onClick={() => setActiveStep(s.step)}
              >
                {s.step}. {s.label}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {steps
              .filter((s) => s.step === activeStep)
              .map((s) => (
                <div key={s.id} className="space-y-2">
                  {s.questions.map((q) => (
                    <div key={q.id} className="space-y-1">
                      <label className="block text-xs font-medium text-slate-200">
                        {q.label}
                        {!q.optional && (
                          <span className="ml-1 text-red-400">*</span>
                        )}
                      </label>
                      {renderQuestionControl(q)}
                    </div>
                  ))}
                </div>
              ))}
          </div>
          {missingRequired.length > 0 && (
            <p className="mt-3 text-xs text-amber-400">
              Fill required fields before finalizing. Missing:{" "}
              {missingRequired.join(", ")}.
            </p>
          )}
        </section>

        <section className="rounded border border-slate-800 bg-slate-950/60 p-3">
          <h2 className="mb-2 text-sm font-semibold text-slate-100">
            Knowledge base (read-only JSON)
          </h2>
          <p className="mb-2 text-xs text-slate-400">
            Edit locally in code, or adjust here and copy out the JSON to save
            back into your files.
          </p>
          <textarea
            className="h-48 w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-100"
            value={kbText}
            onChange={(e) => setKbText(e.target.value)}
          />
        </section>
      </div>

      <div className="flex w-full flex-col gap-4 lg:w-[55%]">
        <section className="rounded border border-slate-800 bg-slate-950/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">
              Deal Brief preview
            </h2>
            <button
              onClick={copyMarkdown}
              className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-900 hover:bg-white"
            >
              Copy Markdown
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs text-slate-200">
            <div>
              <h3 className="font-semibold text-slate-100">
                A. Qualification summary
              </h3>
              <p className="text-slate-300">
                {brief.qualificationSummary || "No summary yet."}
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">
                B. Prospect framing
              </h3>
              <p className="text-slate-300">
                {brief.prospectFraming ||
                  "Insufficient info to frame the prospect."}
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">
                C. Closest comparison
              </h3>
              <p className="text-slate-300">
                {brief.closestComparison.explanation ||
                  "No clear comparison yet."}
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">
                D. Recommended narrative
              </h3>
              {brief.narrativeBeats.length ? (
                <ol className="ml-4 list-decimal space-y-1">
                  {brief.narrativeBeats.map((beat) => (
                    <li key={beat}>{beat}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-slate-300">
                  Narrative will appear as you fill in answers.
                </p>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">
                E. Slide plan
              </h3>
              {brief.slidePlan.length ? (
                <ul className="ml-4 list-disc space-y-1">
                  {brief.slidePlan.map((item) => (
                    <li key={item.slide.id}>
                      <span className="font-medium">{item.slide.title}</span>{" "}
                      <span className="text-slate-400">
                        ({item.slide.section}) — score {item.score}
                      </span>
                      {item.why.length > 0 && (
                        <div className="ml-4 text-[11px] text-slate-400">
                          {item.why.join(" ")}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-300">
                  Slide recommendations will appear as you answer questions.
                </p>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">
                F. Slide adjustments
              </h3>
              {brief.slideAdjustments.length ? (
                <ul className="ml-4 list-disc space-y-1">
                  {brief.slideAdjustments.map((adj) => {
                    const slide = brief.slidePlan.find(
                      (s) => s.slide.id === adj.slideId
                    )?.slide;
                    return (
                      <li key={adj.slideId}>
                        <span className="font-medium">
                          {slide?.title ?? adj.slideId}
                        </span>
                        <ul className="ml-4 list-disc text-[11px] text-slate-300">
                          {adj.notes.map((n) => (
                            <li key={n}>{n}</li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-slate-300">
                  Slide-level tweak guidance will appear here.
                </p>
              )}
            </div>
            {brief.insufficiencies.length > 0 && (
              <div>
                <h3 className="font-semibold text-amber-300">
                  Missing information
                </h3>
                <ul className="ml-4 list-disc text-xs text-amber-300">
                  {brief.insufficiencies.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section className="rounded border border-slate-800 bg-slate-950/60 p-3">
          <h2 className="mb-2 text-sm font-semibold text-slate-100">
            Raw Deal Brief (Markdown)
          </h2>
          <textarea
            className="h-40 w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-100"
            readOnly
            value={markdownBrief}
          />
        </section>
      </div>
    </div>
  );
}

