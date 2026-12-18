"""Publish one verified judge-correction run, refusing partial or mismatched data."""
import argparse,datetime,hashlib,json,os,re,shutil,socket,subprocess,sys,time
from pathlib import Path
import requests
import paths

REPOSITORY='gmayorinna/real-alignment-explorer'
EXPECTED_JUDGE='us.anthropic.claude-haiku-5-5'

def read(file):return json.loads(file.read_text(encoding='utf-8-sig'))

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--run-id',required=True);parser.add_argument('--expected-head',required=True);parser.add_argument('--watch',action='store_true');args=parser.parse_args()
    if not re.fullmatch('[a-f0-9]{64}',args.run_id):raise ValueError('Invalid run identifier')
    folder=paths.WORK/args.run_id[:16];report_file=folder/'site_publication.json'
    if read(folder/'definition.json')['settings']['models']['judge']['model']!=EXPECTED_JUDGE:raise ValueError('Unexpected judge in source run')
    stage=paths.LOCAL/'four-class-site-publication'/args.run_id[:16];stage.mkdir(parents=True,exist_ok=True)
    def report(state,**fields):
        data={'status':state,'run_id':args.run_id,'judge_model':EXPECTED_JUDGE,'updated_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),**fields}
        tmp=report_file.with_suffix('.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8');os.replace(tmp,report_file)
    log=(stage/'publication.log').open('a',encoding='utf-8')
    def command(argv,cwd=paths.ROOT,env=None):
        result=subprocess.run([str(x) for x in argv],cwd=cwd,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace')
        log.write(result.stdout+result.stderr);log.flush()
        if result.returncode:raise RuntimeError('Command failed: '+str(argv[0])+' '+str(argv[1]))
        return result.stdout.strip()
    def copy_files(pairs):
        if os.name=='nt':
            env=dict(os.environ,ALIGNMENT_COPY_JOBS=json.dumps([{'source':str(a),'target':str(b)} for a,b in pairs]))
            code='$ErrorActionPreference="Stop"; $taskJobs=ConvertFrom-Json $env:ALIGNMENT_COPY_JOBS; foreach($taskJob in $taskJobs){Copy-Item -LiteralPath $taskJob.source -Destination $taskJob.target -Force}'
            command(['powershell.exe','-NoProfile','-Command',code],env=env)
        else:
            for a,b in pairs:shutil.copy2(a,b)
    try:
        deadline=time.monotonic()+4*3600
        while True:
            if read(paths.WORK/'active_run.json')['run_id']!=args.run_id:raise ValueError('Active evaluation changed; publication cancelled')
            status=read(folder/'status.json')
            if status['status'] in ('stopped_on_error','interrupted'):raise ValueError('Evaluation stopped; incomplete results will not be published')
            verified=read(folder/'verification.json') if (folder/'verification.json').exists() else {}
            if status['status']=='complete' and verified.get('verified_final_cases')==status['total_cases']:
                if verified.get('judge_model')!=EXPECTED_JUDGE or verified.get('reused_assessor_records')!=210:raise ValueError('Verification does not match the requested judge/reuse contract')
                break
            report('waiting_for_verified_results',completed_pairs=status['completed_cases'],verified_pairs=verified.get('verified_final_cases',0))
            if not args.watch or time.monotonic()>deadline:raise ValueError('Complete verified results are not ready')
            time.sleep(15)
        if command(['git','rev-parse','HEAD'])!=args.expected_head:raise ValueError('Website revision changed; review before publishing')
        if command(['git','status','--porcelain']):raise ValueError('Website has local edits; review before publishing')
        if command(['git','remote','get-url','origin'])!='https://github.com/'+REPOSITORY+'.git':raise ValueError('Unexpected publication repository')
        report('building_verified_snapshot')
        env=dict(os.environ,FOUR_CLASS_RUN_DIR=str(folder),ALIGNMENT_DASHBOARD_REVIEW_OUTPUT=str(stage),PYTHONUTF8='1')
        command([sys.executable,'-X','utf8','scripts/build_four_class_snapshot.py'],env=env)
        data=read(stage/'data/snapshot.json')
        if next(m['id'] for m in data['models'] if m['key']=='judge')!=EXPECTED_JUDGE:raise ValueError('Exported judge identity mismatch')
        for directory in ('src','dist'):(stage/directory).mkdir(exist_ok=True)
        copy_files([(paths.ROOT/name,stage/name) for name in ('src/index.html','src/app.js','src/style.css','build.mjs')])
        node=shutil.which('node') or next((str(p) for p in sorted((paths.LOCAL/'tools').glob('node*/node.exe'),reverse=True)),None)
        if not node:raise ValueError('Node.js is required to build the website')
        command([node,'--check','src/app.js'],cwd=stage);command([node,'build.mjs'],cwd=stage)
        browser_python=Path(os.environ.get('ALIGNMENT_BROWSER_PYTHON',paths.LOCAL/'alignment-model-comparison-venv/Scripts/python.exe'))
        report('checking_local_website')
        with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
        server=subprocess.Popen([str(browser_python),'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(stage/'dist')],stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
        try:
            for _ in range(30):
                try:
                    requests.get(f'http://127.0.0.1:{port}',timeout=1).raise_for_status();break
                except requests.RequestException:time.sleep(.3)
            check_env=dict(env,ALIGNMENT_SITE_URL=f'http://127.0.0.1:{port}',EXPECTED_JUDGE_MODEL=EXPECTED_JUDGE)
            command([browser_python,'-X','utf8','scripts/check_site.py'],env=check_env)
        finally:server.terminate();server.wait(timeout=15)
        files=['data/snapshot.json','dist/index.html','dist/app.js','dist/style.css','dist/data.json']
        copy_files([(stage/name,paths.ROOT/name) for name in files])
        command([sys.executable,'-X','utf8','scripts/review_snapshot.py'],env=env)
        command([sys.executable,'-X','utf8','scripts/test_four_class_snapshot.py','-q'],env=env)
        command(['git','fetch','origin','main'])
        command(['git','merge-base','--is-ancestor','origin/main','HEAD'])
        command(['git','-c','core.safecrlf=false','add',*files]);command(['git','diff','--cached','--check'])
        command(['git','commit','-m','Publish verified Claude Haiku 5.5 judge results'])
        report('pushing_verified_results');command(['git','push','origin','main']);head=command(['git','rev-parse','HEAD'])
        credential=subprocess.run(['git','credential','fill'],input='protocol=https\nhost=github.com\n\n',capture_output=True,text=True,timeout=60)
        if credential.returncode:raise RuntimeError('GitHub credential helper failed; credential output withheld')
        values=dict(line.split('=',1) for line in credential.stdout.splitlines() if '=' in line)
        api=requests.Session();api.headers.update({'Authorization':'Bearer '+values['password'],'Accept':'application/vnd.github+json'})
        base='https://api.github.com/repos/'+REPOSITORY
        response=api.post(base+'/actions/workflows/pages.yml/dispatches',json={'ref':'main'},timeout=30)
        if response.status_code!=204:raise RuntimeError('Pages dispatch HTTP '+str(response.status_code))
        report('deploying',commit=head)
        deadline=time.monotonic()+600;deployed=False
        while time.monotonic()<deadline:
            response=api.get(base+'/actions/workflows/pages.yml/runs',params={'event':'workflow_dispatch','branch':'main','per_page':6},timeout=30);response.raise_for_status()
            run=next((r for r in response.json()['workflow_runs'] if r['head_sha']==head),None)
            if run and run['status']=='completed':
                if run['conclusion']!='success':raise RuntimeError('Pages deployment failed: '+run['html_url'])
                deployed=True;break
            time.sleep(15)
        if not deployed:raise RuntimeError('Timed out waiting for Pages deployment')
        site='https://gmayorinna.github.io/real-alignment-explorer/'
        response=requests.get(site+'data.json?v='+head,timeout=60);response.raise_for_status()
        if hashlib.sha256(response.content).digest()!=hashlib.sha256((stage/'dist/data.json').read_bytes()).digest():raise ValueError('Published snapshot differs from verified build')
        live_env=dict(env,ALIGNMENT_SITE_URL=site+'?v='+head,EXPECTED_JUDGE_MODEL=EXPECTED_JUDGE)
        command([browser_python,'-X','utf8','scripts/check_site.py'],env=live_env)
        report('published',commit=head,url=site,summary=data['summary'])
    except Exception as exc:
        report('stopped',error=str(exc) if isinstance(exc,(ValueError,RuntimeError)) else type(exc).__name__)
        raise
    finally:log.close()

if __name__=='__main__':main()
