"""Review every saved case, quotation and assessment; derive presentation facts.

No model calls or reference labels are created. Case-result fields stay intact.
"""
import json
from collections import Counter
from pathlib import Path
import paths


def read(path):return json.loads(path.read_text(encoding='utf-8'))
def answer(c,k):return c.get('legacy') if k=='legacy' else c['runs']['1'].get(k)
def decision(a):return (a['relevance'],a['score'])


def main():
    data=read(paths.SNAPSHOT)
    settings=None;roles=None;review=None;system=None
    for f in read(paths.FROZEN_MANIFEST)['source_plans']:
        plan=read(Path(f))
        p=read(Path(plan['run_1_dir'])/'protocol.json')
        if settings is not None:assert p['models']==settings and p['review']==review
        settings=p['models'];roles=p['role_prompts'];review=p['review'];system=p['system']
    assert settings==data['protocol']['settings'] and review['score_gap']==1
    counts={};quote_checks=Counter();all_errors=[];audited=[]
    assert len({c['case_id'] for c in data['cases']})==len(data['cases'])==105
    for c in data['cases']:
        project=data['projects'][c['project_ref']];cpf=data['outcomes'][c['cpf_ref']]
        assert project['iso3']==cpf['iso3']==c['iso3']
        for model in data['models']:
            k=model['key'];a=answer(c,k)
            if a is None:continue
            assert a['relevance'] in ('Relevant','Irrelevant',None)
            if a['score'] is not None:assert type(a['score']) is int and a['relevance']=='Relevant' and 0<=a['score']<=5
            for q in a.get('citations',[]):
                text=project['source_text'] if q.get('source_type')=='project' else cpf['source_text'] if q.get('source_type')=='cpf' else ''
                quote=q.get('quote','')
                match='exact' if quote and quote in text else 'whitespace_normalized' if quote and ' '.join(quote.split()) in ' '.join(text.split()) else 'not_found'
                quote_checks[match]+=1
                if match=='not_found':all_errors.append({'case_id':c['case_id'],'model':k,'quote':quote})
            audited.append({'case_id':c['case_id'],'model':k,'decision':a['relevance'],'score':a['score'],
                            'justification_characters':len(a.get('relevance_justification') or '')+len(a.get('score_justification') or ''),
                            'quotes':len(a.get('citations',[]))})
    assert not all_errors,all_errors[:2]
    for model in data['models']:
        k=model['key'];aa=[answer(c,k) for c in data['cases']];aa=[a for a in aa if a]
        counts[k]={'available':len(aa),'relevance':dict(Counter(a['relevance'] or 'No decision' for a in aa)),
                   'grades':{str(n):sum(a['score']==n for a in aa) for n in range(6)}}
    workflow=Counter();triggers=Counter()
    for c in data['cases']:
        r=c['runs']['1'];a,b,f=r['a'],r['b'],r['final'];j=r.get('judge')
        workflow['reviewed' if j else 'retained']+=1
        if a['relevance']==b['relevance']=='Relevant':
            workflow['both_relevant']+=1
            workflow['grade_gap_'+str(abs(a['score']-b['score']))]+=1
        if a['relevance']!=b['relevance']:
            workflow['relevance_disagreement']+=1
            workflow['relevance_disagreement_final_'+f['relevance']]+=1
        if j:
            triggers.update(j['triggers'])
            match='matches_both' if decision(f)==decision(a)==decision(b) else 'matches_a' if decision(f)==decision(a) else 'matches_b' if decision(f)==decision(b) else 'differs_from_both'
            workflow[match]+=1
    def case(pid,outcome):return next(c['case_id'] for c in data['cases'] if c['project_id']==pid and c['outcome_name']==outcome)
    illustrative={
        'opening_relevant':case('P147010','More and better jobs'),
        'opening_irrelevant':case('P147010','Connected communities'),
        'agreement':case('P176543','Connected communities'),
        'weak_boundary':case('P175143','Improved connectivity and power to drive growth'),
        'broad_outcome':case('P180539','Improved agricultural productivity and food security'),
        'unsupported_scope':case('P179749','Supporting urban development, to leverage agglomeration economies'),
        'minimal':case('P174066','More private sector jobs'),
        'withheld':case('P172012','Reduced learning poverty'),
    }
    data['presentation']={
        'methodology':{'models':settings,'roles':roles,'review':{k:review[k] for k in ('score_gap','audit_fraction','stop_on_validation_failure')},
                       'prompt_excerpts':[
                           {'label':'Assessor role','text':roles['assessor'].split('. ')[0]+'.'},
                           {'label':'Source boundary','text':system.split('. ')[1]+'.'},
                           {'label':'Relevance criterion','text':'At least one documented project activity or financed design feature has a specific, plausible connection to an intended change or pathway in this CPF outcome, even if the contribution is incidental.'},
                           {'label':'Judge role','text':roles['judge'].split('. ')[0]+'.'}]},
        'workflow_counts':dict(workflow),'trigger_counts':dict(triggers),'model_counts':counts,
        'illustrative_cases':illustrative,
        'audit':{'pairs':len(data['cases']),'assessments':len(audited),'source_quote_checks':dict(quote_checks),'country_linkage_errors':0},
    }
    paths.OUTPUT.mkdir(parents=True,exist_ok=True)
    (paths.OUTPUT/'snapshot.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    (paths.OUTPUT/'audit.json').write_text(json.dumps({'summary':data['presentation']['audit'],'workflow':dict(workflow),'assessments':audited},indent=2),encoding='utf-8')
    print(json.dumps({'audit':data['presentation']['audit'],'workflow':dict(workflow)},indent=2))


if __name__=='__main__':main()
