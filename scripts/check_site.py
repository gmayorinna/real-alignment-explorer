"""Exercise the built dashboard in Edge, including source and export workflows."""
import csv,io,json,os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
import paths

def main():
    out=paths.OUTPUT/'browser_checks';out.mkdir(parents=True,exist_ok=True)
    errors=[];checks=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',headless=True)
        page=browser.new_page(viewport={'width':1440,'height':1050},device_scale_factor=1)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(os.environ.get('ALIGNMENT_SITE_URL','http://127.0.0.1:8768'),wait_until='networkidle')
        page.wait_for_function('!!window.REALDashboard')
        if os.environ.get('EXPECTED_JUDGE_MODEL'):
            assert page.evaluate('REALDashboard.getData().models.find(m=>m.key==="judge").id')==os.environ['EXPECTED_JUDGE_MODEL']
        assert page.locator('#active-summary').inner_text().startswith('105 project–outcome pairs')
        body=page.locator('body').inner_text()
        assert not re.search(r'\bGPT\b',body,re.I)
        actual_a=page.evaluate('REALDashboard.getData().models.find(m=>m.key==="a").id')
        assert actual_a=='gpt-5.6-luna'
        assert 'Model A' in page.locator('#model-toggles').inner_text()
        assert not re.search(r'Irrelevant|Relevant/0|Microsoft Decision|Exceptional|0–5|0-5',body)
        assert 'Negligible' in body and 'High' in body
        assert 'Reduced learning poverty' in page.locator('#overview-intro').inner_text()
        assert 'agroindustry' in page.locator('#overview-intro').inner_text()
        page.screenshot(path=str(out/'overview_top.png'))
        page.screenshot(path=str(out/'overview.png'),full_page=True)
        checks.append('new scale, opening example and all 105 cases')
        total=page.locator('[data-sankey-route]').evaluate_all('(nodes)=>nodes.reduce((n,x)=>n+Number(x.dataset.count),0)')
        assert total==105
        page.locator('[data-sankey-model="2"]').select_option('judge')
        assert page.locator('[data-sankey-route]').evaluate_all('(nodes)=>nodes.reduce((n,x)=>n+Number(x.dataset.count),0)')==57
        page.locator('[data-sankey-route] path').first.click()
        assert page.locator('#sankey-detail [data-open]').count()>0
        page.locator('#sankey-detail [data-open]').first.click()
        assert page.locator('#case-dialog').evaluate('(x)=>x.open')
        page.locator('#close-case').click()
        checks.append('Sankey paths: 105 all-case and 57 judge-case totals; click-through')
        page.locator('[data-model="judge"]').click()
        page.locator('#common-toggle').check()
        page.locator('.chart-table summary').click()
        table=page.locator('.chart-table tbody tr').all_text_contents()
        assert len(table)==4 and all(t.strip().endswith('57') for t in table)
        checks.append('matched-case chart denominators for conditional judge')
        page.locator('#search').fill('P510448')
        page.wait_for_function('REALDashboard.getFilteredCases().length===5')
        page.locator('[data-page="cases"]').click()
        assert page.locator('.case-table tbody tr:not(.expanded-result-row)').count()==5
        page.locator('[data-expand]').first.click()
        assert page.locator('.expanded-result-row:not([hidden]) .assessment-panel').count()==4
        page.locator('.project-link').first.click()
        assert page.locator('#case-outcome option').count()==5
        assert not re.search(r'\bGPT\b',page.locator('#case-dialog').inner_text(),re.I)
        page.locator('[data-quote-model="a"]').first.click()
        assert page.locator('#active-quote').count()==1
        with page.expect_download() as downloaded:page.locator('#download-case').click()
        downloaded.value.save_as(out/'case.json')
        case=json.loads((out/'case.json').read_text(encoding='utf-8'))
        assert set(case['case']['results'])>={'a','b','final'}
        assert case['case']['results']['a']['model']==actual_a
        assert all(a['rating_score'] in (1,2,3,4) for a in case['case']['results'].values())
        page.locator('#case-outcome').select_option(index=1)
        assert page.locator('#case-dialog').evaluate('(x)=>x.open')
        page.screenshot(path=str(out/'project_comparison.png'),full_page=True)
        page.locator('#close-case').click()
        with page.expect_download() as downloaded:page.locator('#export-csv').click()
        downloaded.value.save_as(out/'comparison.csv')
        records=list(csv.reader(io.StringIO((out/'comparison.csv').read_text(encoding='utf-8-sig'))))
        assert len(records)==6
        code_columns=[i for i,x in enumerate(records[0]) if x.endswith(' code')]
        assert all(row[i] in ('','1','2','3','4') for row in records[1:] for i in code_columns)
        checks.append('project search, inline comparison, source highlighting, outcome switch, JSON and CSV exports')
        page.locator('#reset').click()
        page.locator('#class-filter').select_option('1')
        count=page.evaluate('REALDashboard.getData().summary.class_counts.Negligible')
        assert page.evaluate('REALDashboard.getFilteredCases().length')==count
        if count>15:
            page.locator('[data-table-page="1"]').click()
            assert page.locator('.case-table tbody tr:not(.expanded-result-row)').count()==min(15,count-15)
        page.locator('#reset').click()
        page.locator('#country').select_option('NPL')
        assert page.evaluate('REALDashboard.getFilteredCases().every(c=>c.iso3==="NPL")')
        page.locator('#search').fill('no-such-project')
        page.wait_for_function('REALDashboard.getFilteredCases().length===0')
        assert 'No cases match' in page.locator('#cases').inner_text()
        page.locator('#reset').click()
        checks.append('class and country filters, pagination and empty state')
        page.locator('[data-page="methodology"]').click()
        assert page.locator('.filters').is_hidden()
        assert page.locator('.method-diagram').count()==1
        text=page.locator('#methodology').inner_text()
        assert 'four' in text.lower() and 'Negligible' in text and '0–5' not in text
        assert page.locator('#methodology .prompt-excerpts').count()==0
        assert 'exact prompt excerpt' not in text.lower()
        assert not re.search(r'\bGPT\b',text,re.I)
        page.screenshot(path=str(out/'methodology_top.png'))
        page.screenshot(path=str(out/'methodology.png'),full_page=True)
        page.locator('[data-page="examples"]').click()
        assert page.locator('.example-card').count()==4
        page.locator('#example-model').select_option('judge')
        assert page.locator('.example-card').count()==4
        page.locator('#examples .worked-case').first.locator('summary').first.click()
        assert 'independent assessments' in page.locator('#examples .worked-case').first.inner_text().lower()
        assert not re.search(r'\bGPT\b',page.locator('#examples').inner_text(),re.I)
        checks.append('four representative classes, model selector and worked evidence flows')
        page.locator('[data-page="cost"]').click()
        assert page.locator('.cost-table tbody tr').count()==3
        total=page.evaluate('REALDashboard.getData().costs.total_estimated_usd')
        assert f'{total:.2f}' in page.locator('#cost').inner_text()
        assert 'benchmark' not in page.locator('#cost').inner_text().lower()
        assert not re.search(r'\bGPT\b',page.locator('#cost').inner_text(),re.I)
        checks.append('role labels across all pages and case panels; download preserves original model identity')
        page.screenshot(path=str(out/'cost.png'),full_page=True)
        checks.append('cost estimate uses only this completed evaluation')
        page.locator('[data-page="overview"]').click()
        page.locator('#refresh').click()
        page.wait_for_function('document.querySelector("#notice").textContent==="Results reloaded."')
        assert page.evaluate('REALDashboard.getData().summary.pairs')==105
        assert not re.search(r'\bGPT\b',page.locator('body').inner_text(),re.I)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1')
        page.screenshot(path=str(out/'mobile_overview.png'),full_page=True)
        page.locator('[data-page="methodology"]').click()
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1')
        checks.append('snapshot reload and mobile layout')
        assert not errors,errors
        browser.close()
    report={'passed':checks,'javascript_errors':errors}
    (out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))

if __name__=='__main__':main()
