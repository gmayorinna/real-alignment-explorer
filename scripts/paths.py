"""Portable paths for the completed four-class website export."""
import json,os
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
LOCAL=Path(os.environ.get('LOCALAPPDATA',Path.home()/'.local/share'))/'REALOutcomes'
WORK=Path(os.environ.get('FOUR_CLASS_WORK_ROOT',LOCAL/'alignment-four-class/v1'))
OUTPUT=Path(os.environ.get('ALIGNMENT_DASHBOARD_REVIEW_OUTPUT',LOCAL/'four-class-site-update'))
SNAPSHOT=ROOT/'data/snapshot.json'
RATES=ROOT/'data/model_rates.json'
CURRENT_RUN=Path(os.environ.get('CPF_REVIEW_SITE_RUN',LOCAL/'cpf-alignment-review/runs/2ed867488037c53d'))

def source_run():
    if os.environ.get('FOUR_CLASS_RUN_DIR'):return Path(os.environ['FOUR_CLASS_RUN_DIR'])
    return Path(json.loads((WORK/'active_run.json').read_text(encoding='utf-8-sig'))['folder'])
