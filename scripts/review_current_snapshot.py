"""Check public identities, exact quotations, gates, nulls and chart counts."""

import hashlib, json, re
from collections import Counter
import paths


def validate(d):
    if not d["schema"] == "real-alignment-relevance-criteria-v2":
        raise ValueError(
            "Invalid snapshot: d['schema'] == 'real-alignment-relevance-criteria-v2'"
        )
    if not len({c["case_id"] for c in d["cases"]}) == len(d["cases"]):
        raise ValueError(
            "Invalid snapshot: len({c['case_id'] for c in d['cases']}) == len(d['cases'])"
        )
    quotes = 0

    def check(obj, ids):
        nonlocal quotes
        if isinstance(obj, dict):
            if "quote" in obj and "document_id" in obj:
                if not obj["document_id"] in ids:
                    raise ValueError("Invalid snapshot: obj['document_id'] in ids")
                if not (
                    obj["quote"]
                    and obj["quote"] in d["sources"][obj["document_id"]]["text"]
                ):
                    raise ValueError(
                        "Invalid snapshot: obj['quote'] and obj['quote'] in d['sources'][obj['document_id']]['text']"
                    )
                quotes += 1
            for v in obj.values():
                check(v, ids)
        elif isinstance(obj, list):
            for v in obj:
                check(v, ids)

    for source in d["sources"].values():
        if (
            not hashlib.sha256(source["text"].encode()).hexdigest()
            == source["text_sha256"]
        ):
            raise ValueError(
                "Invalid snapshot: hashlib.sha256(source['text'].encode()).hexdigest() == source['text_sha256']"
            )
        check(source["evidence"], {source["document_id"]})
    for c in d["cases"]:
        ids = {c["project_document_id"], c["cpf_document_id"]}
        for doc_id in ids:
            if not d["sources"][doc_id]["iso3"] == c["iso3"]:
                raise ValueError(
                    "Invalid snapshot: d['sources'][doc_id]['iso3'] == c['iso3']"
                )
        if not d["sources"][c["project_document_id"]]["project_id"] == c["project_id"]:
            raise ValueError(
                "Invalid snapshot: d['sources'][c['project_document_id']]['project_id'] == c['project_id']"
            )
        if not bool(c["review_triggers"]) == ("judge" in c["results"]):
            raise ValueError(
                "Invalid snapshot: bool(c['review_triggers']) == ('judge' in c['results'])"
            )
        for a in c["results"].values():
            r = a["result"]
            agg = a["aggregate"]
            if not r["case_id"] == c["case_id"]:
                raise ValueError("Invalid snapshot: r['case_id'] == c['case_id']")
            check(r, ids)
            if r["relevance"] == "Relevant":
                if not (
                    len(r["criteria"]) == 4
                    and {x["criterion"] for x in r["criteria"]}
                    == {
                        "strategy_alignment",
                        "context_ambition",
                        "responsiveness",
                        "objective_clarity",
                    }
                ):
                    raise ValueError(
                        "Invalid snapshot: len(r['criteria']) == 4 and {x['criterion'] for x in r['criteria']} == {'strategy_alignment', 'context_ambition', 'responsiveness', 'objective_clarity'}"
                    )
                for x in r["criteria"]:
                    if not (
                        x["status"] == "unassessable"
                        and x["score"] is None
                        or (
                            x["status"] == "assessable"
                            and type(x["score"]) is int
                            and (1 <= x["score"] <= 4)
                        )
                    ):
                        raise ValueError(
                            "Invalid snapshot: x['status'] == 'unassessable' and x['score'] is None or (x['status'] == 'assessable' and type(x['score']) is int and (1 <= x['score'] <= 4))"
                        )
                if any((x["score"] is None for x in r["criteria"])):
                    if not (
                        agg["status"] == "pending_evidence"
                        and agg["class_code"] is None
                        and (agg["mean"] is None)
                    ):
                        raise ValueError(
                            "Invalid snapshot: agg['status'] == 'pending_evidence' and agg['class_code'] is None and (agg['mean'] is None)"
                        )
            elif not (not r["criteria"] and agg["class_code"] is None):
                raise ValueError(
                    "Invalid snapshot: not r['criteria'] and agg['class_code'] is None"
                )
        if c["basis"] == "retained_agreement":
            if not not c["review_triggers"]:
                raise ValueError("Invalid snapshot: not c['review_triggers']")
            if (
                not c["results"]["a"]["result"]["relevance"]
                == c["results"]["b"]["result"]["relevance"]
                == c["results"]["final"]["result"]["relevance"]
            ):
                raise ValueError(
                    "Invalid snapshot: c['results']['a']['result']['relevance'] == c['results']['b']['result']['relevance'] == c['results']['final']['result']['relevance']"
                )
    s = d["summary"]
    if not s["pairs"] == len(d["cases"]):
        raise ValueError("Invalid snapshot: s['pairs'] == len(d['cases'])")
    if not s["projects"] == len({(c["iso3"], c["project_id"]) for c in d["cases"]}):
        raise ValueError(
            "Invalid snapshot: s['projects'] == len({(c['iso3'], c['project_id']) for c in d['cases']})"
        )
    if not s["countries"] == len({c["iso3"] for c in d["cases"]}):
        raise ValueError(
            "Invalid snapshot: s['countries'] == len({c['iso3'] for c in d['cases']})"
        )
    if not s["reviewed"] == sum(("judge" in c["results"] for c in d["cases"])):
        raise ValueError(
            "Invalid snapshot: s['reviewed'] == sum(('judge' in c['results'] for c in d['cases']))"
        )
    if not s["final_status"] == dict(
        Counter((c["results"]["final"]["aggregate"]["status"] for c in d["cases"]))
    ):
        raise ValueError(
            "Invalid snapshot: s['final_status'] == dict(Counter((c['results']['final']['aggregate']['status'] for c in d['cases'])))"
        )
    for m in d["models"]:
        if not s["relevance_counts"][m["key"]] == dict(
            Counter(
                (
                    c["results"][m["key"]]["result"]["relevance"] or "Unassessable"
                    for c in d["cases"]
                    if m["key"] in c["results"]
                )
            )
        ):
            raise ValueError(
                "Invalid snapshot: s['relevance_counts'][m['key']] == dict(Counter((c['results'][m['key']]['result']['relevance'] or 'Unassessable' for c in d['cases'] if m['key'] in c['results'])))"
            )
    if not not re.search(
        'AZURE_CLIENT_SECRET|Bearer [A-Za-z0-9]|"access_token"|"client_secret"|C:\\\\\\\\Users\\\\\\\\|OneDrive - WBG|AppData\\\\\\\\',
        json.dumps(d),
    ):
        raise ValueError(
            'Invalid snapshot: not re.search(\'AZURE_CLIENT_SECRET|Bearer [A-Za-z0-9]|"access_token"|"client_secret"|C:\\\\\\\\\\\\\\\\Users\\\\\\\\\\\\\\\\|OneDrive - WBG|AppData\\\\\\\\\\\\\\\\\', json.dumps(d))'
        )
    return {
        "verified_pairs": len(d["cases"]),
        "exact_quotations_checked": quotes,
        "final_status": s["final_status"],
        "relevance_gates_verified": True,
        "source_identities_verified": True,
    }


if __name__ == "__main__":
    print(
        json.dumps(
            validate(json.loads(paths.SNAPSHOT.read_text(encoding="utf-8-sig"))),
            indent=2,
        )
    )
