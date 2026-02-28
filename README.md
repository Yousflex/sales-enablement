## Sales Enablement Slide Navigator

This is a small MVP web app that helps sales reps qualify a deal through a guided flow and get a deterministic recommendation for how to run the conversation and which slides to use.

### How to run the app

- **Install dependencies**

```bash
npm install
```

- **Start the dev server**

```bash
npm run dev
```

Then open `http://localhost:3000` in your browser.

### How knowledge is stored

All knowledge for the recommendation engine is stored locally as JSON under the `data` folder:

- `knowledgeBase.json`:
  - `segments`: market segments and their ICP archetypes.
  - `icpArchetypes`: ICPs with typical pains and buying triggers.
  - `competitors`: competitors and strengths/weaknesses.
  - `productModules`: product modules, differentiators, and inline proof points.
  - `slides`: slide library with tags, conditions, talk tracks, and tweak templates.
  - `slideRules`: deterministic recommendation rules (mandatory / recommended / avoid + scores).
- `questions.json`:
  - Defines the multi-step qualification flow, each step with questions.
  - Each question points to a field in the `ProspectAnswers` model.

To **edit or extend the knowledge base**, edit the JSON files directly and restart the dev server, or:

- Use the in-app JSON editor in the left pane to tweak JSON.
- Copy the edited JSON out of the textarea.
- Paste it back into `data/knowledgeBase.json` or `data/questions.json` in your editor.

The app does **not** write the JSON files for you; all persistence is via these local files.

### Core data models

Key TypeScript types live in `lib/types.ts`:

- `ProspectAnswers`: all answers collected from the qualification flow (segment, pains, trigger, urgency, competitor, stakeholders, etc.).
- `MarketSegment`, `IcpArchetype`, `Competitor`: how we represent segments, archetypes, and competitive set.
- `ProductModule`, `ProofPoint`: modules and associated proof points.
- `Slide`: the slide library:
  - `id`, `title`, `section`
  - `tags`
  - `bestFor` / `avoidIf` conditions (arrays of `Condition`)
  - `defaultTalkTrack`
  - `tweakTemplates` (high-level guidance on how to adjust the slide)
- `SlideRule`: explicit rules for when a slide is mandatory, recommended, or should be avoided, plus a `baseScore`.
- `KnowledgeBase`: top-level container for all of the above.
- `DealBrief`: the structured result the engine emits (framing, narrative, slide plan, adjustments, insufficiencies).

### How recommendations are computed

The core logic lives in `lib/rulesEngine.ts`:

- **Condition evaluation**:
  - `evaluateCondition(answers, condition)` evaluates a single condition against the `ProspectAnswers` object.
  - Supported operators:
    - `"equals"`: scalar equality.
    - `"in"`: scalar field is in a list of allowed values.
    - `"includes"`: list field contains a given value.
    - `"overlaps"`: list field overlaps with a list of values.

- **Slide-level scoring**: `scoreSlides(answers, knowledgeBase)`:
  - Starts from all slides in `knowledgeBase.slides`.
  - Excludes slides whose `avoidIf` conditions match the answers.
  - Adds a base score bump if all `bestFor` conditions match.
  - Evaluates all `slideRules` that target that slide:
    - If any rule’s `avoidIf` matches, the slide is dropped.
    - If a rule’s `mandatoryIf` matches, its `baseScore + 50` is added.
    - Else if a rule’s `recommendedIf` matches, its `baseScore` is added.
  - Returns slides ordered by score, with an explanation string (`why`) per slide describing which rules fired.

- **Closest comparison**:
  - `findClosestIcp`:
    - If `answers.icpId` is provided, it uses that ICP directly.
    - Otherwise, it scores ICPs based on overlap with `primaryPainPoints` and `buyingTrigger`.
  - `findClosestCompetitor`:
    - If `currentSolutionCompetitorId` is set, uses that competitor.
    - Else falls back to the first competitor overlapping the selected segment.

- **Deal Brief**: `buildDealBrief(answers, knowledgeBase)`:
  - Validates that critical fields (segment, pains, urgency) are present; if missing, they are recorded in `insufficiencies`.
  - Builds:
    - `qualificationSummary`: compact, single-line overview.
    - `prospectFraming`: how to think about this prospect and what to emphasize.
    - `closestComparison`: closest competitor + ICP plus a short explanation.
    - `narrativeBeats`: 3–6 deterministic beats ordered by slide section.
    - `slidePlan`: ordered slide list with scores and “why” strings.
    - `slideAdjustments`: per-slide tweak notes from `tweakTemplates`.
  - The UI shows insufficiencies and expects you to fill in missing answers instead of hallucinating.

All recommendations are **fully deterministic** and driven by `knowledgeBase.json` and the prospect answers; there is no AI/LLM logic in the decision-making.

### Guided qualification flow UI

The main UI is in `app/page.tsx`:

- **Left side**:
  - Multi-step qualification flow defined by `data/questions.json`.
  - Each question is mapped to a field on `ProspectAnswers`.
  - Required vs optional fields are respected, and the UI surfaces missing required fields.
  - A simple JSON editor lets you view and tweak the current `knowledgeBase.json` in-memory (for quick experimentation).

- **Right side**:
  - Live Deal Brief preview with sections:
    - A. Qualification summary
    - B. Prospect framing
    - C. Closest comparison
    - D. Recommended narrative
    - E. Slide plan
    - F. Slide adjustments
  - A “Copy Markdown” button copies the full Deal Brief markdown to your clipboard.
  - A raw markdown textarea lets you inspect the exact text that would be exported.

### Running tests

The recommendation engine has unit tests using Vitest:

- Test config: `vitest.config.ts`.
- Tests: `lib/rulesEngine.test.ts`.

Run the tests with:

```bash
npm test
```

The tests cover:

- Basic condition evaluation (`equals`, `in`, `includes`).
- Slide scoring for mandatory and recommended slides.
- Deal Brief generation, including insufficiency reporting when key fields are missing.

