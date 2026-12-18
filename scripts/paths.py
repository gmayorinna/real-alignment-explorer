"""Portable paths; importing this module never requires private run data."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCAL = (
    Path(os.environ.get("LOCALAPPDATA", Path.home() / ".local/share")) / "REALOutcomes"
)
OUTPUT = Path(
    os.environ.get("ALIGNMENT_DASHBOARD_REVIEW_OUTPUT", LOCAL / "alignment-site-checks")
)
SNAPSHOT = ROOT / "data/snapshot.json"
RATES = ROOT / "data/model_rates.json"


def current_run():
    """Require an explicit source run to prevent publishing stale evaluations."""
    configured = os.environ.get("CPF_REVIEW_SITE_RUN")
    if not configured:
        raise ValueError("Set CPF_REVIEW_SITE_RUN to the completed evaluation folder")
    folder = Path(configured).expanduser().resolve()
    if not (folder / "definition.json").is_file():
        raise ValueError("CPF_REVIEW_SITE_RUN does not contain a run definition")
    return folder
