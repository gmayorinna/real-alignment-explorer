REAL Alignment Explorer

Dashboard for 105 project-CPF outcome pairs, 24 projects and 10 countries.
The default comparison shows all 105 pairs. A matched-sample filter restricts
the comparison to the 101 pairs with original Gemini 2.5 Flash results.

Explore
  Overview: model coverage, relevance/strength charts, findings and agreement.
  Project & outcome search: country/P-number filters and original source text.
  Representative cases: label/grade coverage, disagreements and review outcomes.
  Methodology: original A/B review workflow and separate model-test procedures.

Files
  src/                 HTML template, CSS and browser JavaScript
  data/snapshot.json   Exported input text and model-result snapshot
  build.mjs            Dependency-free Node.js build
  dist/                Built standalone HTML and refreshable JSON snapshot
  .openai/hosting.json Hosting project identity; contains no credentials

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
