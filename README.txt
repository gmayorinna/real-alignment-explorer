REAL Alignment Explorer

Dashboard for 105 project-CPF outcome pairs, 24 projects and 10 countries.
The default comparison uses the 101 pairs with original Gemini 2.5 Flash results.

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
