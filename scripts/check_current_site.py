"""Browser regression checks for relevance gates, criterion nulls and exports."""
import csv,io,json,os,threading,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
import paths

def main():
    out=paths.OUTPUT/'current-browser-checks';out.mkdir(parents=True,exist_ok=True)
    errors=[]
    server=None
    url=os.environ.get('ALIGNMENT_SITE_URL')
    if not url:
        handler=functools.partial(SimpleHTTPRequestHandler,directory=str(paths.ROOT/'dist'))
        server=ThreadingHTTPServer(('127.0.0.1',0),handler)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url='http://127.0.0.1:'+str(server.server_port)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',headless=True)
        page=browser.new_page(viewport={'width':1440,'height':1000})
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url,wait_until='networkidle')
        page.wait_for_function('!!window.REALDashboard')
        data=page.evaluate('REALDashboard.getData()')
        assert data['summary']['pairs']==105
        assert data['summary']['final_status']=={'pending_evidence':86,'irrelevant':19}
        assert data['summary']['relevance_counts']['a']=={'Relevant':93,'Irrelevant':12}
        assert data['summary']['relevance_counts']['b']=={'Relevant':57,'Irrelevant':48}
        assert '86 / 19' in page.locator('#overview').inner_text()
        assert 'Overall classes pending' in page.locator('#overview').inner_text()
        assert page.locator('[data-route]').count()>0
        page.locator('[data-route]').first.focus()
        page.locator('[data-route]').first.press('Enter')
        assert page.locator('#route-detail [data-open]').count()>0
        page.locator('#route-detail [data-open]').first.click()
        assert page.locator('#case-dialog').evaluate('(x)=>x.open')
        assert page.locator('#case-content .model-card').count()==4
        page.locator('#close-case').click()
        page.locator('[data-sankey="2"]').select_option('judge')
        assert '73 matched pairs' in page.locator('#overview').inner_text()
        page.locator('#criterion').select_option('responsiveness')
        page.screenshot(path=str(out/'overview.png'),full_page=True)
        page.locator('[data-page="cases"]').click()
        page.locator('#search').fill('P510448')
        page.wait_for_function('REALDashboard.getFilteredCases().length===5')
        page.locator('.case-table [data-open]').first.click()
        assert page.locator('#case-outcome option').count()==5
        assert page.locator('.criterion-detail').count()>0
        with page.expect_download() as event:page.locator('#download-case').click()
        event.value.save_as(out/'case.json')
        case=json.loads((out/'case.json').read_text(encoding='utf-8'))
        assert len(case['sources'])==2
        for a in case['case']['results'].values():
            if a['aggregate']['status']=='pending_evidence':assert a['aggregate']['class_code'] is None
        page.locator('#close-case').click()
        with page.expect_download() as event:page.locator('#export-csv').click()
        event.value.save_as(out/'results.csv')
        rows=list(csv.reader(io.StringIO((out/'results.csv').read_text(encoding='utf-8-sig'))))
        assert len(rows)==6
        page.locator('#reset').click()
        page.locator('#class-filter').select_option('irrelevant')
        assert page.evaluate('REALDashboard.getFilteredCases().length')==19
        page.locator('#class-filter').select_option('pending_evidence')
        assert page.evaluate('REALDashboard.getFilteredCases().length')==86
        page.locator('#reset').click()
        page.locator('[data-page="methodology"]').click()
        assert page.locator('.filters').is_hidden()
        assert page.locator('.review-lanes>section').count()==2
        text=page.locator('#methodology').inner_text()
        assert 'Separate rubric call' in text and 'No random audit' in text
        assert 'Exact midpoint' in text and 'pending evidence' in text
        page.screenshot(path=str(out/'methodology.png'),full_page=True)
        page.locator('[data-page="examples"]').click()
        assert page.locator('.worked-case').count()>=5
        page.locator('.worked-case summary').first.click()
        assert page.locator('.worked-body .model-card').count()>=3
        page.locator('[data-page="cost"]').click()
        assert '24 projects' in page.locator('#cost').inner_text()
        page.screenshot(path=str(out/'cost.png'),full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        page.locator('[data-page="overview"]').click()
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+2')
        page.screenshot(path=str(out/'mobile.png'),full_page=True)
        assert not errors,errors
        browser.close()
    if server:server.shutdown();server.server_close()
    print(json.dumps({'browser_errors':errors,'checks':'overview, charts, Sankey, search, 5 outcomes, status filters, sources, explanations, JSON/CSV, methodology, examples, costs, mobile','verified_pairs':105},indent=2))
if __name__=='__main__':main()
