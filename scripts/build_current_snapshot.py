"""Export verified relevance-first results using an explicit public field list."""

import json
from collections import Counter
from pathlib import PureWindowsPath
import paths


def read(p):
    return json.loads(p.read_text(encoding="utf-8-sig"))


def write(p, v):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(
        json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )


def main():
    from cpf_alignment_review.verify import verify
    from cpf_alignment_review.quotation import original_span

    folder = paths.current_run()
    report = verify(folder)
    definition = read(folder / "definition.json")
    bundle = read(folder / "inputs.json")
    if report["verified_cases"] != report["planned_cases"]:
        raise ValueError("Only complete verified evaluations can be exported")
    rolemap = {"assessor_a": "a", "assessor_b": "b", "judge": "judge"}
    configuration = definition["configuration"]
    models = [
        {
            "key": key,
            "id": configuration["models"][role]["model"],
            "name": name,
            "role": label,
            "color": color,
        }
        for role, key, name, label, color in [
            ("assessor_a", "a", "Model A", "Independent assessor A", "#087f8c"),
            (
                "assessor_b",
                "b",
                "Gemini 3.8 Flash",
                "Independent assessor B",
                "#4a73b8",
            ),
            ("judge", "judge", "Claude Haiku 5.5", "Conditional judge C", "#327a58"),
        ]
    ]
    models.append(
        {
            "key": "final",
            "id": None,
            "name": "Workflow result",
            "role": "Final decision",
            "color": "#284553",
        }
    )
    sources = {}
    cases = []

    def source(doc_id, extraction):
        d = bundle["documents"][doc_id]
        row = {
            k: d.get(k)
            for k in (
                "document_id",
                "kind",
                "country",
                "iso3",
                "project_id",
                "coverage",
                "text",
                "text_sha256",
            )
        }
        row["source_filename"] = PureWindowsPath(d.get("source_filename", "")).name
        row["evidence"] = extraction
        sources[doc_id] = row

    for file in (folder / "final").glob("*.json"):
        final = read(file)
        c = final["case"]
        for doc_id, extraction in final["extracted_outcomes_and_indicators"].items():
            source(doc_id, extraction)
        row = {
            k: c[k]
            for k in (
                "case_id",
                "country",
                "iso3",
                "project_id",
                "project_name",
                "outcome_name",
                "outcome_key",
                "outcome_description",
                "project_document_id",
                "cpf_document_id",
            )
        }
        row.update(
            review_triggers=final["review_triggers"], basis=final["basis"], results={}
        )
        for role, a in final["assessments"].items():
            row["results"][rolemap[role]] = {
                "model": a["model"],
                "result": a["result"],
                "aggregate": a["aggregate"],
            }
        row["results"]["final"] = {
            "model": None,
            "result": final["result"],
            "aggregate": final["aggregate"],
        }
        cases.append(row)
    cases.sort(key=lambda c: (c["country"], c["project_id"], c["outcome_name"]))

    def literal_quotes(obj):
        if isinstance(obj, dict):
            if "quote" in obj and "document_id" in obj:
                text = sources[obj["document_id"]]["text"]
                if obj["quote"] not in text:
                    span = original_span(obj["quote"], text)
                    if span is None:
                        raise ValueError(
                            "Cannot resolve a public quotation to an exact source passage"
                        )
                    obj["model_quote_before_spacing_restoration"] = obj["quote"]
                    obj["quote"] = span["source_quote"]
            for v in obj.values():
                literal_quotes(v)
        elif isinstance(obj, list):
            for v in obj:
                literal_quotes(v)

    literal_quotes(cases)
    literal_quotes(sources)
    relevance_counts = {
        m["key"]: dict(
            Counter(
                c["results"][m["key"]]["result"]["relevance"] or "Unassessable"
                for c in cases
                if m["key"] in c["results"]
            )
        )
        for m in models
    }
    summary = {
        "pairs": len(cases),
        "projects": len({(c["iso3"], c["project_id"]) for c in cases}),
        "countries": len({c["iso3"] for c in cases}),
        "reviewed": sum("judge" in c["results"] for c in cases),
        "relevance_counts": relevance_counts,
        "relevance_agreed": sum(
            c["results"]["a"]["result"]["relevance"]
            == c["results"]["b"]["result"]["relevance"]
            for c in cases
        ),
        "final_status": dict(
            Counter(c["results"]["final"]["aggregate"]["status"] for c in cases)
        ),
        "trigger_counts": dict(Counter(t for c in cases for t in c["review_triggers"])),
    }
    examples = []
    for label, test in [
        (
            "Irrelevant: rubric stops",
            lambda c: c["results"]["final"]["result"]["relevance"] == "Irrelevant",
        ),
        (
            "Relevance disagreement",
            lambda c: "relevance_disagreement" in c["review_triggers"],
        ),
        (
            "Agreement retained",
            lambda c: c["basis"] == "retained_agreement"
            and c["results"]["final"]["result"]["relevance"] == "Relevant",
        ),
    ]:
        c = next((c for c in cases if test(c)), None)
        if c:
            examples.append({"category": label, "case_id": c["case_id"]})
    for score, label in enumerate(["Negligible", "Modest", "Substantial", "High"], 1):
        c = next(
            (
                c
                for c in cases
                if any(
                    x["criterion"] == "strategy_alignment" and x["score"] == score
                    for x in c["results"]["final"]["result"]["criteria"]
                )
            ),
            None,
        )
        if c:
            examples.append(
                {
                    "category": f"Strategy alignment: {label} ({score})",
                    "case_id": c["case_id"],
                }
            )
    pricebook = read(paths.RATES)
    cost_rows = {}
    unpriced = 0
    for file in (folder / "calls").glob("**/*.json"):
        call = read(file)
        usage = call["response"].get("usage") or {}
        mid = call["model"]["model"]
        rate = pricebook["rates"].get(mid)
        key = (call["role"], mid)
        row = cost_rows.setdefault(
            key,
            {
                "role": call["role"],
                "model_id": mid,
                "calls": 0,
                "priced_calls": 0,
                "input_tokens": 0,
                "output_tokens": 0,
                "estimated_usd": 0,
            },
        )
        row["calls"] += 1
        cached = 0
        if "promptTokenCount" in usage:
            incoming = usage["promptTokenCount"]
            outgoing = usage.get("candidatesTokenCount", 0) + usage.get(
                "thoughtsTokenCount", 0
            )
            cached = usage.get("cachedContentTokenCount", 0)
        elif "input_tokens" in usage:
            incoming = usage["input_tokens"]
            outgoing = usage.get("output_tokens", 0)
            cached = (usage.get("input_tokens_details") or {}).get("cached_tokens", 0)
        elif "inputTokens" in usage:
            cached = usage.get("cacheReadInputTokens", 0)
            incoming = (
                usage["inputTokens"] + cached + usage.get("cacheWriteInputTokens", 0)
            )
            outgoing = usage.get("outputTokens", 0)
        elif "prompt_tokens" in usage:
            incoming = usage["prompt_tokens"]
            outgoing = usage.get("completion_tokens", 0)
            cached = (usage.get("prompt_tokens_details") or {}).get("cached_tokens", 0)
        else:
            unpriced += 1
            continue
        if not rate:
            unpriced += 1
            continue
        long = rate.get("threshold") and incoming > rate["threshold"]
        ir = rate["long_input"] if long else rate["input"]
        orr = rate["long_output"] if long else rate["output"]
        row["priced_calls"] += 1
        row["input_tokens"] += incoming
        row["output_tokens"] += outgoing
        row["estimated_usd"] += (
            (incoming - cached) * ir
            + cached
            * (rate.get("cache_read") if rate.get("cache_read") is not None else ir)
            + outgoing * orr
        ) / 1e6
    data = {
        "schema": "real-alignment-relevance-criteria-v2",
        "generated_at": read(folder / "status.json")["updated_at"],
        "evaluation_id": report["run_id"][:16],
        "summary": summary,
        "models": models,
        "sources": sources,
        "cases": cases,
        "examples": examples,
        "protocol": {
            "rubric": configuration["rubric"],
            "models": configuration["models"],
            "concurrency": configuration["settings"]["max_in_flight"],
            "random_audit_fraction": 0,
        },
        "costs": {
            "rows": list(cost_rows.values()),
            "unpriced_calls": unpriced,
            "basis": pricebook["basis"],
        },
    }
    from review_current_snapshot import validate

    audit = validate(data)
    write(paths.ROOT / "data/snapshot.json", data)
    write(paths.ROOT / "data/current_audit.json", audit)
    print(json.dumps({"summary": summary, "audit": audit}, indent=2))


if __name__ == "__main__":
    main()
