Alignment score — relevance first and four equally weighted criteria

105 verified project–CPF outcome pairs, 24 projects, 10 countries.
Relevance: 86 Relevant; 19 Irrelevant. A/B relevance agreement: 69/105.
Conditional judge C reviewed 73 cases; 32 retained agreement.
86 overall classes remain pending because responsiveness is unassessable.
Irrelevant receives no rubric score. Pending is not a zero or a low class.

Independent A/B screens precede separate rubric calls for Relevant pairs.
Strategy alignment, country context/ambition, responsiveness, and objective
clarity each have 25% weight. Scores 1–4: Negligible, Modest, Substantial, High.
Any missing criterion leaves the overall mean and class null.
Review is triggered by relevance differences, criterion score differences,
evidence sufficiency differences or source-supported requests. No random audit.
Retained agreement preserves both models' reasons and quotation sets.

Pages: overview, methodology, representative cases, all results, cost estimate.
The overview includes binary relevance charts, individual criterion distributions,
three-model relevance paths, and agreement. Case details include original source
text, extracted evidence/outcomes/indicators, each criterion's explanation,
nearest alternatives, exact quotations, and adjudicator resolutions.
Model A's provider identifier is retained in downloadable data; the presentation
uses its role label. Model B is Gemini 3.8 Flash; C is Claude Haiku 5.5.

Refresh (requires the review package on PYTHONPATH):
  python scripts/build_current_snapshot.py
  python scripts/review_current_snapshot.py
  node --check src/app.js
  node build.mjs
  python -m http.server 8768 --bind 127.0.0.1 --directory dist
  python scripts/check_current_site.py

All filesystem defaults live in scripts/paths.py. CPF_REVIEW_SITE_RUN selects
the source run. The exporter requires complete verified results and rejects
mismatched project/country references, unsupported quotations, invalid scores,
and numerical overall classes with missing criteria. Source responses, internal
paths, credentials and connection settings are not included in the website.
GitHub Pages publication uses the existing manual workflow. Older four-class
export/review scripts remain historical tools and must not be used for this
relevance-first schema.

Cost estimates use saved catalogue prices and recorded calls, not invoices.
The site does not call model APIs. Reload fetches the published data snapshot.
