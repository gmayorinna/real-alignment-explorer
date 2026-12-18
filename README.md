# Alignment score explorer

A static website for exploring how projects align with outcomes in their
country's latest CPF. It shows model comparisons, methodology, explanations,
source quotations and estimated costs. It reads saved results and makes no
model API calls.

The method screens relevance first. Relevant pairs receive four equally
weighted criterion scores from 1 to 4. A conditional judge reviews differences.
Missing evidence leaves the overall class pending; Irrelevant has no score.

The overview explains result statuses, separates relevance from criterion scores,
and reports agreement on matched cases. The methodology includes the workflow,
equal-weight formula, class thresholds, review triggers and evidence rules.
Each case has a side-by-side decision matrix and expandable explanations.
Quotation links highlight the exact passage in the supplied source text;
extracted evidence, outcomes and indicators are also available in readable form.

The overview has separate Sankey diagrams for binary relevance and four-class
criterion scores. The class view includes Irrelevant and Unassessable as unscored
states, preserving disagreement cases; a checkbox restricts it to assessable
Relevant pairs shared by the selected models. Changing the criterion does not
impute missing responsiveness or change the original combined results.

## Folder layout

- `src/`: website HTML, CSS and JavaScript.
- `data/`: reviewed public results and saved price estimates.
- `scripts/`: data export, validation and browser checks; paths live in `paths.py`.
- `tests/`: regression tests for invalid sources, scores and summaries.
- `dist/`: generated website deployed to GitHub Pages. Edit `src/`, then rebuild.
- `archive/four_class/`: previous-method scripts, retained for reference.

## Build and preview

Use Node.js 22+ and Python 3.11+ from this folder:

```sh
npm run check
npm run build
npm run serve
```

Open <http://127.0.0.1:8768>. Source formatting follows `.editorconfig`.
For optional browser checks, install `requirements-dev.txt`, run
`python -m playwright install chromium`, then `npm run test:browser`.
`ALIGNMENT_BROWSER_CHANNEL=msedge` selects an installed Microsoft Edge.

## Refresh results

Install the sibling `cpf_alignment_review` package in your Python environment.
Set `CPF_REVIEW_SITE_RUN` to the completed evaluation folder, then run:

```sh
npm run data:refresh
npm run check
npm run build
```

The exporter verifies the evaluation and validates sources, quotations, relevance
gates and chart totals before replacing the public snapshot. Keep credentials,
raw API responses and private files outside this repository. Review the data
before publishing: the GitHub Pages website is public.

Checks run automatically on pushes and pull requests. Publishing is separate:
run **Publish dashboard to GitHub Pages** manually in GitHub Actions.
