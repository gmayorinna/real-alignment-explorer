"""Check public identities, exact quotations, gates, nulls and chart counts."""
import hashlib,json,re
from collections import Counter
import paths

def validate(d):
    assert d['schema']=='real-alignment-relevance-criteria-v2'
    assert len({c['case_id'] for c in d['cases']})==len(d['cases'])
    quotes=0
    def check(obj,ids):
        nonlocal quotes
        if isinstance(obj,dict):
            if 'quote' in obj and 'document_id' in obj:
                assert obj['document_id'] in ids
                assert obj['quote'] in d['sources'][obj['document_id']]['text'];quotes+=1
            for v in obj.values():check(v,ids)
        elif isinstance(obj,list):
            for v in obj:check(v,ids)
    for source in d['sources'].values():
        assert hashlib.sha256(source['text'].encode()).hexdigest()==source['text_sha256']
        check(source['evidence'],{source['document_id']})
    for c in d['cases']:
        ids={c['project_document_id'],c['cpf_document_id']}
        for doc_id in ids:assert d['sources'][doc_id]['iso3']==c['iso3']
        assert d['sources'][c['project_document_id']]['project_id']==c['project_id']
        assert bool(c['review_triggers'])==('judge' in c['results'])
        for a in c['results'].values():
            r=a['result'];agg=a['aggregate'];assert r['case_id']==c['case_id']
            check(r,ids)
            if r['relevance']=='Relevant':
                assert len(r['criteria'])==4
                for x in r['criteria']:
                    assert (x['status']=='unassessable' and x['score'] is None) or (x['status']=='assessable' and type(x['score']) is int and 1<=x['score']<=4)
                if any(x['score'] is None for x in r['criteria']):assert agg['status']=='pending_evidence' and agg['class_code'] is None and agg['mean'] is None
            else:assert not r['criteria'] and agg['class_code'] is None
        if c['basis']=='retained_agreement':
            assert not c['review_triggers']
            assert c['results']['a']['result']['relevance']==c['results']['b']['result']['relevance']==c['results']['final']['result']['relevance']
    s=d['summary'];assert s['pairs']==len(d['cases'])
    assert s['final_status']==dict(Counter(c['results']['final']['aggregate']['status'] for c in d['cases']))
    for m in d['models']:assert s['relevance_counts'][m['key']]==dict(Counter(c['results'][m['key']]['result']['relevance'] or 'Unassessable' for c in d['cases'] if m['key'] in c['results']))
    assert not re.search(r'AZURE_CLIENT_SECRET|Bearer [A-Za-z0-9]|"access_token"|"client_secret"|C:\\\\Users\\\\|OneDrive - WBG|AppData\\\\',json.dumps(d))
    return {'verified_pairs':len(d['cases']),'exact_quotations_checked':quotes,'final_status':s['final_status'],'relevance_gates_verified':True,'source_identities_verified':True}
if __name__=='__main__':print(json.dumps(validate(json.loads(paths.SNAPSHOT.read_text(encoding='utf-8-sig'))),indent=2))
