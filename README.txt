REAL Alignment Explorer

Dashboard for 105 project-CPF outcome pairs, 24 projects and 10 countries.
The default comparison shows all 105 pairs. A matched-sample filter restricts
the comparison to the 101 pairs with original Gemini 2.5 Flash results.

Explore
  Overview: goal, project example, result charts, evidence-linked findings and agreement.
  Methodology: workflow figure, saved model settings, role/prompt excerpts and worked cases.
  Representative cases: evidence-to-decision flows and examples across labels/grades.
  All results: searchable model comparison with parallel justifications and quotations.
  Benchmarks & cost: saved repeatability and prompt tests, planned checks, model
  cost estimates and average cost per project, including recorded corrections.

Files
  src/                 HTML template, CSS and browser JavaScript
  data/snapshot.json   Exported input text and model-result snapshot
  build.mjs            Dependency-free Node.js build
  dist/                Built standalone HTML and refreshable JSON snapshot
  .openai/hosting.json Hosting project identity; contains no credentials
  scripts/             Saved-snapshot review and quotation/configuration audit

Build and preview
  node build.mjs
  python -m http.server 8080 --bind 127.0.0.1 --directory dist
  Open http://127.0.0.1:8080

No model API keys, Databricks tokens or Python environment are needed to view it.
The GitHub repository and GitHub Pages dashboard are public. The published
snapshot includes source extracts and model outputs. No credentials are included.
The GitHub Actions workflow publishes only when started manually.

Updating results
  Replace data/snapshot.json with a new dashboard data.json export.
  Run node build.mjs and deploy the updated static build.
  Reload snapshot fetches the deployed data.json; it does not call model APIs,
  Databricks or the original pipeline. Import JSON also works in an offline copy.

Interpretation
  Binary relevance is separate from contribution strength 0-5.
  Modern Relevant/0 means Minimal; Irrelevant has no numeric grade.
  Original Gemini 2.5 Flash encoded Irrelevant as 0.
  Microsoft Decision-1.1 has binary relevance/probabilities, without grades.
  Missing or withheld decisions are excluded from chart bars, never recoded.
  Common Relevant only compares grades on pairs graded by every selected model.
  Pairwise relevance agreement uses each pair of models' answered denominator.
  Example cases illustrate saved outcomes; they are not a statistical sample.

Saved-data review
  python scripts/review_snapshot.py
  Requires the local frozen comparison manifest and source-plan protocols.
  Writes a staged snapshot and audit under LOCALAPPDATA/REALOutcomes.
  Verifies every stored quotation and source-country link; derives workflow
  counts and confirms the saved model settings. It makes no model API calls.

Haiku judge pilot
  Twelve selected disagreement cases, each assessed in two anonymous answer orders.
  The original-order Haiku judgment is compared with Terra and Haiku's earlier
  independent answer. The reversed order measures order sensitivity.
  Haiku judge outputs are additional assessments, preserving original workflow finals.

Cost estimates
  Rates come from the user-supplied mAI Factory catalogue/model entries.
  Counts include recorded retries and schema/source corrections. Missing usage is
  unpriced. Gemini thinking output is counted; OpenAI reasoning is already included.
  Known cache rates are applied; unlisted cache categories use ordinary input rates.
  Main-comparison costs cover one assessment evaluation; linked repeated and
  prompt-variation tests and the judge pilot are reported separately. Earlier
  evidence extraction and non-model infrastructure are outside these estimates.
  These are catalogue-rate estimates from recorded usage, not invoices.

Three-model Sankey
  On Overview, choose three assessments and switch between binary relevance and
  conditional contribution strength. The same matched cases appear in all three
  columns. Band width is case count; select a band to inspect its project/outcome
  cases, source texts and model explanations. Global country/search/case filters
  apply. Missing or undecided answers and withheld grades are excluded explicitly.
  The three Sankey selectors are independent of the bar-chart model toggles.
