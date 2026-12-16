"""Check the exported classes, source identities, quotations and chart totals."""
import hashlib,json,re
from collections import Counter
import paths

CLASSES={'Negligible':1,'Modest':2,'Substantial':3,'High':4}
def norm(text):return ' '.join(text.split())

def validate(data):
    assert data['schema']=='real-alignment-dashboard-four-class-v1'
    assert data['classes']==CLASSES
    assert {m['key'] for m in data['models']}=={'a','b','judge','final'}
    assert len({c['case_id'] for c in data['cases']})==len(data['cases'])
    counts=Counter();agreed=reviewed=quotes=0
    for c in data['cases']:
        p=data['projects'][c['project_ref']];cpf=data['outcomes'][c['cpf_ref']]
        assert p['iso3']==cpf['iso3']==c['iso3']
        assert p['project_id']==c['project_id'] and cpf['outcome_name']==c['outcome_name']
        assert p['text_sha256']==hashlib.sha256(p['source_text'].encode()).hexdigest()
        assert cpf['text_sha256']==hashlib.sha256(cpf['source_text'].encode()).hexdigest()
        a,b,f=(c['results'][k] for k in ('a','b','final'))
        assert bool(c['review_triggers'])==('judge' in c['results'])
        assert ('class_disagreement' in c['review_triggers'])==(a['rating_score']!=b['rating_score'])
        if not c['review_triggers']:assert a['rating_score']==b['rating_score']==f['rating_score']
        agreed+=a['rating_score']==b['rating_score'];reviewed+='judge' in c['results']
        counts[f['rating_label']]+=1
        for role,result in c['results'].items():
            if role!='final':assert result['model']==next(m['id'] for m in data['models'] if m['key']==role)
            assert result['decision_status']=='assessed'
            assert type(result['rating_score']) is int and CLASSES[result['rating_label']]==result['rating_score']
            assert result['justification'].strip()
            kinds=set()
            for q in result['citations']:
                assert q['source_type'] in ('project','cpf')
                source=p if q['source_type']=='project' else cpf
                assert q['quote'] and norm(q['quote']) in norm(source['source_text'])
                kinds.add(q['source_type']);quotes+=1
            assert kinds=={'project','cpf'}
    s=data['summary']
    assert s['pairs']==len(data['cases']) and s['agreed']==agreed and s['reviewed']==reviewed
    assert s['class_counts']==dict(counts)
    assert s['projects']==len(data['projects']) and s['countries']==len({c['iso3'] for c in data['cases']})
    assert s['retained']+s['reviewed']==s['pairs']
    public=json.dumps(data,ensure_ascii=False)
    assert not re.search(r'AZURE_CLIENT_SECRET|Bearer [A-Za-z0-9]|"access_token"|"client_secret"|C:\\\\Users\\\\|OneDrive - WBG|AppData\\\\',public)
    return {'pairs':len(data['cases']),'projects':len(data['projects']),'countries':s['countries'],'source_quotations_checked':quotes,'classes_checked':dict(counts),'a_b_agreement':agreed,'reviewed':reviewed}

if __name__=='__main__':
    data=json.loads(paths.SNAPSHOT.read_text(encoding='utf-8-sig'))
    report=validate(data);paths.OUTPUT.mkdir(parents=True,exist_ok=True)
    (paths.OUTPUT/'website_audit.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))
