Alignment score — four-class project–CPF assessment

Completed evaluation: 24 projects, 10 countries, 105 project–outcome pairs.
Classes: Negligible (1), Modest (2), Substantial (3), High (4).
Each assessable pair receives a class directly.

Assessor A: GPT-5.6 Luna. Assessor B: Gemini 3.8 Flash.
Conditional judge C: Claude Haiku 5.5. C reviews 57 pairs; 48 retain agreement.
Final class counts are exported from the verified run into data/snapshot.json.

Pages
  Overview: purpose, project example, class distributions, findings, Sankey,
            A/B agreement matrix and adjudication outcomes.
  Methodology: source inputs, evidence, independent four-class assessments,
               selective review, model roles/settings and worked examples.
  Representative cases: all four classes and complete evidence-to-decision flows.
  All results: project search, country/class filters, parallel explanations,
               original source excerpts, exact quotations and JSON/CSV export.
  Cost estimate: recorded usage for this evaluation and estimated average cost.

The corrected evaluation reuses the original 210 A/B answers and replaces only
the 57 conditional judgments with Haiku. The previous Terra judgments remain
in their archived run; they are never relabelled as Haiku results.

The snapshot contains only this four-class evaluation. C has a result only
where review was triggered. Chart legends show the number of available pairs.
The matched-case option and Sankey use cases present for every selected model.
The final workflow decision retains agreement or follows C; it is derived from
the model assessments. Retained agreement preserves both explanations/citation sets.

Files
  src/                      HTML, CSS and browser JavaScript
  data/snapshot.json        Public four-class results and source excerpts
  data/model_rates.json     User-supplied mAI Factory catalogue rates
  scripts/paths.py           Portable input, staging and output locations
  scripts/build_four_class_snapshot.py   Build a snapshot from a completed run
  scripts/review_snapshot.py             Check identities, classes and quotations
  scripts/test_four_class_snapshot.py    Public-data regression checks
  scripts/check_site.py                  Browser interaction checks (Playwright/Edge)
  build.mjs                 Dependency-free static build
  dist/                     Published static website and refreshable data.json

Build and review
  node --check src/app.js
  python scripts/review_snapshot.py
  python scripts/test_four_class_snapshot.py
  node build.mjs
  python -m http.server 8768 --bind 127.0.0.1 --directory dist
  python scripts/check_site.py

Refresh the source data
  python scripts/build_four_class_snapshot.py
  The exporter reads the completed run identified by the four-class active-run
  pointer. FOUR_CLASS_RUN_DIR can select a different completed run.
  It stages data/snapshot.json under ALIGNMENT_DASHBOARD_REVIEW_OUTPUT, defaulting
  to the user's local REALOutcomes/four-class-site-update folder. Copy that staged
  file to this checkout's data/snapshot.json, review and build before publishing.

Publication
  The GitHub repository and GitHub Pages site are public. Only dist/ is deployed.
  Source excerpts and model judgments are public; API responses, credentials,
  access tokens, local machine paths and internal connection details are excluded.
  GitHub Actions publication is manual through the existing Pages workflow.

Costs
  Estimates use the supplied catalogue rates and recorded API usage, including
  retries and connectivity preflights. Gemini thinking tokens are included;
  OpenAI reasoning tokens are already included in output usage. Unlisted cache
  write rates use ordinary input rates. Judge averages cover reviewed projects.
  Reload results fetches the published data.json and makes no model API calls.
