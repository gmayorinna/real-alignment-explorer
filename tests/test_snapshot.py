"""Guard the published data contract; fixtures come from a saved snapshot."""

import copy
import json
import sys
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from review_current_snapshot import validate


class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = json.loads((ROOT / "data/snapshot.json").read_text(encoding="utf-8"))
        case = next(
            c
            for c in data["cases"]
            if c["results"]["final"]["result"]["relevance"] == "Relevant"
        )
        data["cases"] = [case]
        data["sources"] = {
            k: data["sources"][k]
            for k in (case["project_document_id"], case["cpf_document_id"])
        }
        summary = data["summary"]
        summary.update(
            pairs=1, projects=1, countries=1, reviewed=int("judge" in case["results"])
        )
        summary["final_status"] = {case["results"]["final"]["aggregate"]["status"]: 1}
        summary["relevance_counts"] = {
            m["key"]: dict(
                Counter(
                    c["results"][m["key"]]["result"]["relevance"] or "Unassessable"
                    for c in data["cases"]
                    if m["key"] in c["results"]
                )
            )
            for m in data["models"]
        }
        cls.fixture = data

    def setUp(self):
        self.data = copy.deepcopy(self.fixture)
        self.case = self.data["cases"][0]

    def test_valid_snapshot(self):
        self.assertEqual(validate(self.data)["verified_pairs"], 1)

    def test_duplicate_case_is_rejected(self):
        self.data["cases"].append(self.case)
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_country_project_and_source_hash_mismatches_are_rejected(self):
        source = self.data["sources"][self.case["project_document_id"]]
        for key, value in (
            ("iso3", "BAD"),
            ("project_id", "P999999"),
            ("text_sha256", "bad"),
        ):
            with self.subTest(key=key):
                original = source[key]
                source[key] = value
                with self.assertRaises(ValueError):
                    validate(self.data)
                source[key] = original

    def test_unsupported_quotation_is_rejected(self):
        self.case["results"]["final"]["result"]["relevance_citations"][0][
            "quote"
        ] = "Invented evidence"
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_pending_evidence_cannot_have_an_overall_class(self):
        self.case["results"]["final"]["aggregate"]["class_code"] = 4
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_wrong_or_duplicate_criteria_are_rejected(self):
        rows = self.case["results"]["final"]["result"]["criteria"]
        rows[0]["criterion"] = rows[1]["criterion"]
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_irrelevant_cannot_keep_rubric_scores(self):
        self.case["results"]["final"]["result"]["relevance"] = "Irrelevant"
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_score_outside_scale_is_rejected(self):
        row = next(
            x
            for x in self.case["results"]["final"]["result"]["criteria"]
            if x["score"] is not None
        )
        row["score"] = 5
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_chart_total_mismatch_is_rejected(self):
        self.data["summary"]["relevance_counts"]["final"]["Relevant"] += 1
        with self.assertRaises(ValueError):
            validate(self.data)

    def test_judge_without_trigger_is_rejected(self):
        self.case["review_triggers"] = (
            [] if "judge" in self.case["results"] else ["relevance_disagreement"]
        )
        with self.assertRaises(ValueError):
            validate(self.data)


if __name__ == "__main__":
    unittest.main()
