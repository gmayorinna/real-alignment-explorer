"""Export only the completed four-class results and public source excerpts."""
import copy,json,re
from collections import Counter
from pathlib import PureWindowsPath
import paths
from review_snapshot import validate,CLASSES

def read(file):return json.loads(file.read_text(encoding='utf-8-sig'))
def basename(value):return PureWindowsPath(str(value or '')).name
MODELS=[]
def configured_models(definition):
    names={'gpt-5.6-luna':'GPT-5.6 Luna','gemini-3.8-flash':'Gemini 3.8 Flash','gpt-5.6-terra':'GPT-5.6 Terra','us.anthropic.claude-haiku-5-5':'Claude Haiku 5.5'}
    colors={'gpt-5.6-luna':'#087F8C','gemini-3.8-flash':'#4A73B8','gpt-5.6-terra':'#B17B24','us.anthropic.claude-haiku-5-5':'#327A58'}
    rows=[]
    for role,key,label in [('assessor_a','a','Assessor A'),('assessor_b','b','Assessor B'),('judge','judge','Conditional judge C')]:
        name=definition['settings']['models'][role]['model']
        rows.append({'key':key,'name':names.get(name,name),'id':name,'role':label,'color':colors.get(name,'#7558A4')})
    return rows+[{'key':'final','name':'Workflow final decision','id':None,'role':'Final result','color':'#284553'}]

def source_record(raw,evidence):
    fields=('country','input_id','iso3','project_id','project_name','cpf_document_id','outcome_name','outcome_key','outcome','source_text','source_fields','text_sha256')
    result={k:raw[k] for k in fields if k in raw}
    result['source_filename']=basename(raw.get('source_filename'))
    result['evidence']=copy.deepcopy(evidence)
    return result

def assessment(raw,project,cpf):
    fields=('model','decision_status','rating_label','rating_score','justification','boundary_explanation','main_gap','context_limitations','missing_information','causal_pathway','rubric_factors','fact_checks','review_recommended','review_reasons','claims','adjudication_summary','resolution')
    result={k:copy.deepcopy(raw[k]) for k in fields if k in raw}
    result['citations']=[]
    for q in raw['citations']:
        source=project if q['source_type']=='project' else cpf
        result['citations'].append({**{k:q[k] for k in ('id','quote_id','source_type','quote','supports','assessor_role') if k in q},'source_filename':source['source_filename'],'source_match':'exact' if q['quote'] in source['source_text'] else 'whitespace_normalized'})
    return result

def costs(folder,pricebook,case_index,results,definition):
    rows={m['id']:{'model':m['name'],'role':m['role'],'model_id':m['id'],'calls':0,'priced_calls':0,'unpriced_calls':0,'input_tokens':0,'output_tokens':0,'estimated_usd':0,'projects_set':set(),'pairs_set':set(),'preflight_calls':0} for m in MODELS if m['id']}
    calls=[(f,False) for f in (folder/'calls').glob('**/*.json')]
    parent=definition.get('reused_assessors')
    if parent:
        source=folder.parent/parent['source_folder']
        for file in (source/'calls').glob('**/*.json'):
            if read(file)['role'] in ('assessor_a','assessor_b'):calls.append((file,True))
    additional=0
    for file,reused in calls:
        record=read(file);row=rows[record['model']];row['calls']+=1
        row['reused_calls']=row.get('reused_calls',0)+int(reused)
        row['preflight_calls']+=record['attempt']==0
        if record['attempt']>0:
            c=case_index[record['case_id']];row['projects_set'].add((c['iso3'],c['project_id']));row['pairs_set'].add(c['case_id'])
        response=json.loads(record['response_json']);usage=response.get('usage') or {};rate=pricebook['rates'][record['model']]
        if 'input_tokens' in usage:
            incoming=usage['input_tokens'];outgoing=usage.get('output_tokens',0);cached=(usage.get('input_tokens_details') or {}).get('cached_tokens',0)
        elif 'promptTokenCount' in usage:
            incoming=usage['promptTokenCount'];outgoing=usage.get('candidatesTokenCount',0)+usage.get('thoughtsTokenCount',0);cached=usage.get('cachedContentTokenCount',0)
        elif 'inputTokens' in usage:
            cached=usage.get('cacheReadInputTokens',usage.get('cacheReadInputTokenCount',0))
            written=usage.get('cacheWriteInputTokens',usage.get('cacheWriteInputTokenCount',0))
            incoming=usage['inputTokens']+cached+written;outgoing=usage.get('outputTokens',0)
        else:row['unpriced_calls']+=1;continue
        assert 0<=cached<=incoming
        row['priced_calls']+=1;row['input_tokens']+=incoming;row['output_tokens']+=outgoing
        long=rate.get('threshold') is not None and incoming>rate['threshold']
        ir=rate['long_input'] if long else rate['input'];orr=rate['long_output'] if long else rate['output']
        value=((incoming-cached)*ir+cached*(rate.get('cache_read') if rate.get('cache_read') is not None else ir)+outgoing*orr)/1_000_000
        row['estimated_usd']+=value
        if not reused:additional+=value
    for row in rows.values():
        row['projects']=len(row.pop('projects_set'));row['pairs']=len(row.pop('pairs_set'))
        row['average_per_project_usd']=row['estimated_usd']/row['projects'] if row['projects'] else None
        row['successful_assessments']=sum(m['id']==row['model_id'] and any(a.get('model')==m['id'] for a in c['results'].values()) for m in MODELS if m['id'] for c in results)
    total=sum(r['estimated_usd'] for r in rows.values())
    return {'currency':'USD','pricebook':pricebook,'models':list(rows.values()),'total_estimated_usd':total,'additional_run_estimated_usd':additional,'assessors_reused':bool(parent),'average_workflow_per_project_usd':total/len({(c['iso3'],c['project_id']) for c in results}),'basis':'Recorded API usage, including corrections and connectivity preflights, priced with the supplied catalogue. Reused A/B costs come from their original calls; only replacement-judge calls are additional. Gemini thinking tokens are included; OpenAI reasoning tokens are already in output usage. Unknown cache-write rates use ordinary input rates.'}

def main():
    global MODELS
    folder=paths.source_run();bundle=read(folder/'results_all_countries.json');definition=read(folder/'definition.json');verification=read(folder/'verification.json')
    assert bundle['summary']['completed_pairs']==bundle['summary']['total_pairs']==verification['verified_final_cases']
    MODELS=configured_models(definition)
    assert verification.get('judge_model',definition['settings']['models']['judge']['model'])==definition['settings']['models']['judge']['model']
    result={'schema':'real-alignment-dashboard-four-class-v1','generated_at':verification['verified_at'],'evaluation_id':verification['run_id'][:16],'classes':CLASSES,'models':MODELS,'projects':{},'outcomes':{},'cases':[]}
    role_map={'assessor_a':'a','assessor_b':'b','judge':'judge'}
    for item in bundle['cases']:
        c=item['case'];p=source_record(item['project'],item['project_evidence']);cpf=source_record(item['cpf'],item['cpf_evidence'])
        result['projects'][p['input_id']]=p;result['outcomes'][cpf['input_id']]=cpf
        case={k:c[k] for k in ('case_id','country','iso3','project_id','project_name','outcome_name','outcome_key')}
        case.update(project_ref=p['input_id'],cpf_ref=cpf['input_id'],review_triggers=item['final']['review_triggers'],final_basis=item['final']['final_basis'])
        case['results']={role_map[k]:assessment(v,p,cpf) for k,v in item['assessments'].items()}
        final=item['final'];chosen={**final['assessment'],**{k:final[k] for k in ('decision_status','rating_label','rating_score','justification','citations')}}
        case['results']['final']=assessment(chosen,p,cpf);case['results']['final']['basis']=final['final_basis']
        case['results']['final'].pop('model',None)
        result['cases'].append(case)
    result['cases'].sort(key=lambda c:(c['country'],c['project_id'],c['outcome_name']))
    cases=result['cases'];gap=Counter();boundaries=Counter();distribution=Counter();triggers=Counter();agreed=reviewed=0;judge_matches=Counter()
    for c in cases:
        a,b,f=(c['results'][k] for k in ('a','b','final'));x,y,z=(a['rating_score'],b['rating_score'],f['rating_score'])
        gap[abs(x-y)]+=1;distribution[f['rating_label']]+=1;agreed+=x==y;triggers.update(c['review_triggers'])
        if x!=y:boundaries[f'{min(x,y)}–{max(x,y)}']+=1
        if 'judge' in c['results']:
            reviewed+=1;judge_matches['both' if z==x==y else 'a' if z==x else 'b' if z==y else 'neither']+=1
    result['summary']={'pairs':len(cases),'projects':len(result['projects']),'countries':len({c['iso3'] for c in cases}),'agreed':agreed,'disagreed':len(cases)-agreed,'reviewed':reviewed,'retained':len(cases)-reviewed,'agreed_but_reviewed':sum(c['results']['a']['rating_score']==c['results']['b']['rating_score'] and 'judge' in c['results'] for c in cases),'class_counts':dict(distribution),'gap_counts':dict(gap),'disagreement_boundaries':dict(boundaries),'trigger_counts':dict(triggers),'judge_matches':dict(judge_matches)}
    settings=definition['settings']['models']
    result['protocol']={'rubric':definition['rubric'],'assessor_role':definition['assessor_role'],'judge_role':definition['judge_role'],'system':definition['system'],'settings':{role_map[k]:{'model':v['model'],'max_output_tokens':v['max_output_tokens'],'settings':v['settings']} for k,v in settings.items()},'source_policy':'One project description and one outcome from the country’s selected latest CPF, with its description and Theory of Change. Existing source-linked evidence is reused.','review_policy':'Any class difference; insufficient evidence; a specific source-supported review request; direct versus no contribution; core versus peripheral; or financed project activity versus background. There is no random audit.'}
    def find(pid,text):return next(c['case_id'] for c in cases if c['project_id']==pid and text.lower() in c['outcome_name'].lower())
    third=next((c for c in cases if 'judge' in c['results'] and c['results']['final']['rating_score'] not in (c['results']['a']['rating_score'],c['results']['b']['rating_score'])),None)
    result['examples']=[{'category':'High alignment','case_id':find('P510448','Reduced learning poverty'),'description':'The project’s core education design and the CPF learning outcome match directly.'},
                        {'category':'Negligible alignment','case_id':find('P510448','agroindustry'),'description':'An education project assessed against a distinct private-investment and agroindustry pathway.'},
                        {'category':'Energy-access class boundary','case_id':find('P510448','energy'),'description':'The judge weighs documented school-level solar provisions against the project’s education focus.'},
                        {'category':'Substantial alignment','case_id':find('P180076','health and nutrition'),'description':'A livelihood project supports a concrete nutrition pathway while retaining a different core objective.'},
                        {'category':'Judge selects a third class' if third else 'Institutional pathway: adjudication','case_id':third['case_id'] if third else find('P179040','Capable institutions'),'description':'The final judgment is checked against the sources and can differ from both initial classes.'},
                        {'category':'Governance class boundary','case_id':find('P510448','governance'),'description':'The judge checks the education-specific governance pathway and the project’s supported contribution.'}]
    pricebook=read(paths.RATES);pricebook['rates']={m['id']:pricebook['rates'][m['id']] for m in MODELS if m['id']}
    result['costs']=costs(folder,pricebook,{c['case_id']:c for c in cases},cases,definition)
    audit=validate(result);paths.OUTPUT.mkdir(parents=True,exist_ok=True)
    (paths.OUTPUT/'data').mkdir(exist_ok=True)
    (paths.OUTPUT/'data/snapshot.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    (paths.OUTPUT/'website_audit.json').write_text(json.dumps(audit,indent=2),encoding='utf-8')
    print(json.dumps({'audit':audit,'summary':result['summary'],'estimated_total_usd':result['costs']['total_estimated_usd']},indent=2))

if __name__=='__main__':main()
