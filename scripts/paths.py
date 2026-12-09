"""Portable paths for the dashboard's saved-data review."""
import os
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SNAPSHOT=ROOT/'data/snapshot.json'
LOCAL=Path(os.environ.get('LOCALAPPDATA',Path.home()/'.local/share'))/'REALOutcomes'
OUTPUT=Path(os.environ.get('ALIGNMENT_DASHBOARD_REVIEW_OUTPUT',LOCAL/'presentation-dashboard-20261209'))
FROZEN_MANIFEST=LOCAL/'decision-relevance/20261202/input_data/manifest.json'
