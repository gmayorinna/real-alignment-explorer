"""Browser regression checks for relevance gates, criterion nulls and exports."""

import csv, io, json, os, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
import paths
from contextlib import ExitStack
from collections import Counter


def main():
    with ExitStack() as cleanup:
        out = paths.OUTPUT / "current-browser-checks"
        out.mkdir(parents=True, exist_ok=True)
        errors = []
        server = None
        url = os.environ.get("ALIGNMENT_SITE_URL")
        if not url:
            handler = functools.partial(
                SimpleHTTPRequestHandler, directory=str(paths.ROOT / "dist")
            )
            server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            cleanup.callback(server.server_close)
            cleanup.callback(server.shutdown)
            url = "http://127.0.0.1:" + str(server.server_port)
        with sync_playwright() as p:
            channel = os.environ.get("ALIGNMENT_BROWSER_CHANNEL")
            browser = p.chromium.launch(
                headless=True, **({"channel": channel} if channel else {})
            )
            page = browser.new_page(viewport={"width": 1440, "height": 1000})
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url, wait_until="networkidle")
            page.wait_for_function("!!window.REALDashboard")
            data = page.evaluate("REALDashboard.getData()")
            expected = json.loads(paths.SNAPSHOT.read_text(encoding="utf-8-sig"))
            assert data["summary"] == expected["summary"]
            assert (
                str(data["summary"]["relevance_counts"]["final"].get("Relevant", 0))
                + " / "
                + str(data["summary"]["relevance_counts"]["final"].get("Irrelevant", 0))
                in page.locator("#overview").inner_text()
            )
            assert "Overall classes pending" in page.locator("#overview").inner_text()
            assert page.locator(".reading-guide").count() == 1
            assert (
                "Agreement on criterion scores"
                in page.locator("#overview").inner_text()
            )
            page.locator("#matched-criteria").check()
            matched = sum(
                all(
                    c["results"][k]["result"]["relevance"] == "Relevant"
                    for k in ("a", "b")
                )
                for c in data["cases"]
            )
            assert (
                str(matched) + " matched assessable pairs"
                in page.locator("#overview").inner_text()
            )
            page.locator("#criterion").select_option("responsiveness")
            assert (
                "No matched assessable scores" in page.locator("#overview").inner_text()
            )
            page.locator("#matched-criteria").uncheck()
            page.locator("#criterion").select_option("strategy_alignment")
            assert page.locator(".class-sankey .class-scale-legend .badge").count() == 4
            assert page.locator(".class-sankey .flow-band").count() > 0
            class_path = page.locator(".class-sankey .flow-band").first
            class_path.focus()
            class_path.press("Enter")
            assert page.locator("#class-route-detail [data-open]").count() > 0
            page.locator("#class-sankey-metric").select_option("responsiveness")
            assert (
                "No scored classes for this criterion"
                in page.locator(".class-sankey").inner_text()
            )
            page.locator("#class-matched-only").check()
            assert (
                "No matched assessable class results"
                in page.locator(".class-sankey").inner_text()
            )
            page.locator("#class-matched-only").uncheck()
            page.locator("#class-sankey-metric").select_option("strategy_alignment")
            assert page.locator("[data-route]").count() > 0
            page.locator("[data-route]").first.focus()
            page.locator("[data-route]").first.press("Enter")
            assert page.locator("#route-detail [data-open]").count() > 0
            page.locator("#route-detail [data-open]").first.click()
            assert page.locator("#case-dialog").evaluate("(x)=>x.open")
            assert page.locator("#case-content .model-card").count() == 4
            page.locator("#close-case").click()
            page.locator('[data-sankey="2"]').select_option("judge")
            assert (
                str(data["summary"]["reviewed"]) + " matched pairs"
                in page.locator("#overview").inner_text()
            )
            page.locator("#criterion").select_option("responsiveness")
            page.screenshot(path=str(out / "overview.png"), full_page=True)
            page.locator('[data-page="cases"]').click()
            project_counts = Counter(c["project_id"] for c in data["cases"])
            pid, project_pairs = project_counts.most_common(1)[0]
            page.locator("#search").fill(pid)
            page.wait_for_function(
                "n=>REALDashboard.getFilteredCases().length===n", arg=project_pairs
            )
            page.locator(".case-table [data-open]").first.click()
            assert page.locator("#case-outcome option").count() == project_pairs
            assert page.locator(".criterion-detail").count() > 0
            assert page.locator("#case-content .decision-matrix tbody tr").count() == 4
            button = page.locator("#case-content .model-card [data-source-quote]").first
            source_id = button.get_attribute("data-source-quote")
            start = int(button.get_attribute("data-source-start"))
            length = int(button.get_attribute("data-source-length"))
            expected_quote = data["sources"][source_id]["text"][start : start + length]
            button.click()
            assert page.locator("#active-quote").inner_text() == expected_quote
            assert page.locator("#active-quote").evaluate(
                '(el)=>el.closest("details.source-card").open'
            )

            with page.expect_download() as event:
                page.locator("#download-case").click()
            event.value.save_as(out / "case.json")
            case = json.loads((out / "case.json").read_text(encoding="utf-8"))
            assert len(case["sources"]) == 2
            for a in case["case"]["results"].values():
                if a["aggregate"]["status"] == "pending_evidence":
                    assert a["aggregate"]["class_code"] is None
            page.locator("#close-case").click()
            with page.expect_download() as event:
                page.locator("#export-csv").click()
            event.value.save_as(out / "results.csv")
            rows = list(
                csv.reader(
                    io.StringIO((out / "results.csv").read_text(encoding="utf-8-sig"))
                )
            )
            assert len(rows) == project_pairs + 1
            page.locator("#reset").click()
            page.locator("#class-filter").select_option("irrelevant")
            assert page.evaluate("REALDashboard.getFilteredCases().length") == data[
                "summary"
            ]["final_status"].get("irrelevant", 0)
            page.locator("#class-filter").select_option("pending_evidence")
            assert page.evaluate("REALDashboard.getFilteredCases().length") == data[
                "summary"
            ]["final_status"].get("pending_evidence", 0)
            page.locator("#reset").click()
            page.locator('[data-page="methodology"]').click()
            assert page.locator(".filters").is_hidden()
            assert page.locator(".review-lanes>section").count() == 2
            text = page.locator("#methodology").inner_text()
            assert "Separate rubric call" in text and "No random audit" in text
            assert "Exact midpoint" in text and "pending evidence" in text
            assert page.locator("#score-thresholds tbody tr").count() == 4
            assert "Alignment score = 0.25S + 0.25C + 0.25R + 0.25O" in text

            page.screenshot(path=str(out / "methodology.png"), full_page=True)
            page.locator('[data-page="examples"]').click()
            assert page.locator(".worked-case").count() >= 5
            page.locator(".worked-case summary").first.click()
            assert page.locator(".worked-body .model-card").count() >= 3
            assert page.locator(".worked-body .decision-matrix").count() >= 1
            assert page.locator(".example-purpose").count() > 0

            page.locator('[data-page="cost"]').click()
            assert (
                str(data["summary"]["projects"]) + " projects"
                in page.locator("#cost").inner_text()
            )
            page.screenshot(path=str(out / "cost.png"), full_page=True)
            page.set_viewport_size({"width": 390, "height": 844})
            page.locator('[data-page="overview"]').click()
            assert page.evaluate(
                "document.documentElement.scrollWidth<=window.innerWidth+2"
            )
            page.screenshot(path=str(out / "mobile.png"), full_page=True)
            assert not errors, errors
            browser.close()
        print(
            json.dumps(
                {
                    "browser_errors": errors,
                    "checks": "overview, charts, Sankey, search, 5 outcomes, status filters, sources, explanations, JSON/CSV, methodology, examples, costs, mobile",
                    "verified_pairs": data["summary"]["pairs"],
                },
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
