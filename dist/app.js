(() => {
'use strict';
let D=JSON.parse(document.getElementById('embedded-data').textContent);
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={page:'overview',models:new Set(['legacy','a','b','decision','ergo','haiku']),query:'',country:'',scope:'all',filter:'all',tablePage:0,exampleModel:'ergo',common:false,caseId:null,sankeyModels:['a','b','haiku'],sankeyMode:'strength',sankeyRoute:null};
const titles={cost:['Cost estimate','Average model costs and findings from the completed experiments.'],overview:['Project–CPF alignment','Assess whether a project contributes to its country’s CPF outcomes, and how strongly it aligns.'],methodology:['How alignment is assessed','The evidence, assessment roles and review rules behind the results.'],examples:['From evidence to decision','Worked cases and examples across relevance labels and contribution grades.'],cases:['All project–outcome results','Compare model decisions, justifications and supporting quotations for each project.']};
const gradeNames=['Minimal','Limited','Moderate','Substantial','Strong','Exceptional'];
const binary=a=>a&&['Relevant','Irrelevant'].includes(a.relevance);
const numeric=a=>a&&a.relevance==='Relevant'&&Number.isInteger(a.score)&&a.score>=0&&a.score<=5;
const model=k=>D.models.find(m=>m.key===k);
const selected=()=>D.models.filter(m=>S.models.has(m.key));
const ans=(c,k)=>k==='legacy'?c.legacy:c.runs['1']?.[k];
const pct=(n,d)=>d?`${(n/d*100).toFixed(1)}%`:'—';
const short=(s,n=180)=>{s=String(s||'');return s.length>n?s.slice(0,n).trim()+'…':s;};
const state=a=>!a?'Not available':!binary(a)?'No decision':a.relevance==='Irrelevant'?'Irrelevant':numeric(a)?String(a.score):'Unscored';
function notice(text){$('#notice').textContent=text;$('#notice').hidden=!text;}
function stats(c){
 const ms=selected(),aa=ms.map(m=>ans(c,m.key)),answered=aa.filter(binary),scored=ms.filter(m=>m.kind!=='relevance_only');
 const grades=scored.map(m=>ans(c,m.key)).filter(numeric).map(a=>a.score);
 const sameLabel=answered.length===aa.length&&answered.length>=2&&new Set(answered.map(a=>a.relevance)).size===1;
 return {relevanceDiff:new Set(answered.map(a=>a.relevance)).size>1,
 scoreDiff:grades.length>=2&&new Set(grades).size>1,
 agree:sameLabel&&(answered[0].relevance==='Irrelevant'||grades.length===scored.length&&grades.length>=2&&new Set(grades).size===1),
 review:ms.some(m=>{const a=ans(c,m.key);return !a||!binary(a)||(m.kind!=='relevance_only'&&a.relevance==='Relevant'&&!numeric(a));})};
}
function baseCases(){return D.cases.filter(c=>(S.scope!=='matched'||c.legacy)&&(!S.country||c.iso3===S.country)&&(!S.query||[c.project_id,c.project_name,c.country,c.iso3,c.outcome_name,c.outcome_key].join(' ').toLocaleLowerCase().includes(S.query.toLocaleLowerCase())));}
function cases(){return baseCases().filter(c=>{if(S.filter==='all')return true;const s=stats(c);return S.filter==='relevance-diff'?s.relevanceDiff:S.filter==='score-diff'?s.scoreDiff:S.filter==='judge'?!!ans(c,'judge'):S.filter==='review'?s.review:s.agree;});}
function badge(a){if(!a)return '<span class="muted small">Not available</span>';if(!binary(a))return '<span class="badge review">No decision</span>';if(a.relevance==='Irrelevant')return '<span class="badge irrelevant">Irrelevant</span>';return '<span class="badge">Relevant</span>'+ (numeric(a)?`<span class="grade">${a.score}</span>`:model('decision')&&a.explanation_availability?'':` <span class="badge review">Grade withheld</span>`);}
function compactResult(a){if(!a)return '—';if(!binary(a))return 'No decision';return a.relevance==='Irrelevant'?'Irrelevant':numeric(a)?`Relevant / ${a.score}`:'Relevant';}
function legend(ms){return `<div class="chart-legend">${ms.map(m=>`<span style="--color:${m.color}"><i class="swatch"></i>${esc(m.name)}</span>`).join('')}</div>`;}
function metric(label,value,note){return `<div class="metric"><div class="metric-label">${esc(label)}</div><div class="metric-value">${esc(value)}</div><div class="metric-note">${esc(note)}</div></div>`;}
function countsTable(categories,ms,counts){return `<details class="chart-table"><summary>Show exact counts</summary><div class="table-scroll"><table class="small-table"><thead><tr><th>Model</th>${categories.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${ms.map((m,i)=>`<tr><td>${esc(m.name)}</td>${counts[i].map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;}
function bars(categories,ms,counts,description){if(!ms.length)return '<p class="empty">Select a scored model to see this comparison.</p>';const W=780,H=340,L=38,R=10,T=20,B=55,plotW=W-L-R,plotH=H-T-B,max=Math.max(1,...counts.flat()),step=max<=10?2:max<=40?5:max<=100?20:Math.ceil(max/5/10)*10,limit=Math.ceil(max/step)*step,group=plotW/categories.length,bw=Math.min(44,(group*.72)/ms.length),groupWidth=bw*ms.length;let out=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(description)}">`;
 for(let v=0;v<=limit;v+=step){const y=T+plotH-v/limit*plotH;out+=`<text x="${L-9}" y="${y+4}" text-anchor="end">${v}</text>`;}
 categories.forEach((cat,i)=>{const cx=L+group*(i+.5);out+=`<text x="${cx}" y="${H-29}" text-anchor="middle">${esc(cat)}</text>`;ms.forEach((m,j)=>{const v=counts[j][i],h=v/limit*plotH;out+=`<rect class="bar" x="${cx-groupWidth/2+j*bw}" y="${T+plotH-h}" width="${Math.max(2,bw-2)}" height="${h}" fill="${m.color}"><title>${esc(m.name)} · ${esc(cat)}: ${v}</title></rect>`;});});out+='</svg>';return out+legend(ms)+countsTable(categories,ms,counts);}

const caseByType=key=>D.cases.find(c=>c.case_id===D.presentation?.illustrative_cases[key]);
const triggerNames={relevance_disagreement:'Different relevance labels',score_disagreement:'Grades differ by at least one point',insufficient_evidence:'An assessor reports insufficient evidence',unresolved_material_issue:'An assessor requests review of a source-supported issue',structured_rationale_conflict_directness:'Direct versus no contribution',structured_rationale_conflict_centrality:'Core versus peripheral contribution',project_fact_scope_conflict:'Financed activity versus background'};
const stageName=k=>({a:'Model A',b:'Model B',judge:'Model C',haiku_judge:'Alternative judge',final:'Workflow result'}[k]||model(k)?.name||k);
function adjudication(c){return ans(c,'judge')?.raw?.assessment?.adjudication_summary||'';}
function preferredQuote(c,kind,a=null){
 const pool=a?(a.citations||[]):['final','a','b','haiku','ergo'].flatMap(k=>ans(c,k)?.citations||[]);
 const options=pool.filter(q=>q.source_type===kind&&q.quote);
 options.sort((x,y)=>pool.filter(q=>q.quote===y.quote).length-pool.filter(q=>q.quote===x.quote).length);
 return options[0];
}
function quoteBlock(q,label=''){return q?`<div class="evidence-excerpt"><div class="evidence-label">${esc(label|| (q.source_type==='project'?'Project text':'CPF text'))}${q.id?' · '+esc(q.id):''}</div><blockquote>${esc(q.quote)}</blockquote>${q.supports?`<p class="quote-support">${esc(q.supports)}</p>`:''}</div>`:'';}
function activityFor(c){
 const p=D.projects[c.project_ref],q=preferredQuote(c,'project');
 return (p.evidence?.activities||[]).find(a=>a.evidence_ids?.includes(q?.id))?.text||p.evidence?.pdo?.text||(p.evidence?.activities||[])[0]?.text||p.source_text;
}
function openingExample(){
 const c=caseByType('opening_relevant'),other=caseByType('opening_irrelevant');if(!c)return '';
 const p=D.projects[c.project_ref];
 return `<article class="panel opening-example"><div class="eyebrow">ONE PROJECT · TWO CPF OUTCOMES</div><h2>${esc(c.project_name)}</h2><p class="case-caption">${esc(c.country)} · ${esc(c.project_id)} · CPF FY25–31</p><p class="opening-focus">${esc(activityFor(c))}</p><div class="opening-outcomes">${[c,other].filter(Boolean).map(x=>{
 const a=ans(x,'final'),cpf=D.outcomes[x.cpf_ref];
 return `<section class="outcome-example"><div class="eyebrow">CPF OUTCOME</div><h3>${esc(x.outcome_name)}</h3><p>${esc(cpf.outcome?.description_short||short(cpf.source_text,320))}</p><div class="final-verdict"><span>Workflow result</span>${badge(a)}</div><p>${esc(a.relevance_justification)}</p><div class="opening-assessors"><span>${esc(model('a').name)}: ${esc(compactResult(ans(x,'a')))}</span><span>${esc(model('b').name)}: ${esc(compactResult(ans(x,'b')))}</span></div><button class="text-button" data-open="${x.case_id}">Read the assessment and source text</button></section>`;
 }).join('')}</div><p class="notes">A project is assessed against each CPF outcome separately. A Relevant result receives a strength grade from 0 to 5.</p></article>`;
}
function assessmentPanel(c,k,{full=false}={}){
 const m=model(k),a=ans(c,k);if(!m||!a)return '';
 const reason=a.relevance_justification||a.explanation_availability||'';
 const strength=a.score_justification&&a.score_justification!==reason?a.score_justification:'';
 return `<article class="assessment-panel" style="--color:${m.color}"><header><div class="eyebrow">${esc(stageName(k))}</div><h3>${esc(m.name)}</h3>${badge(a)}</header><div class="label">Relevance justification</div><p>${esc(reason)}</p>${strength?`<div class="label">Strength justification</div><p>${esc(full?strength:short(strength,450))}</p>${!full&&strength.length>450?`<details><summary>Complete strength justification</summary><p>${esc(strength)}</p></details>`:''}`:''}${a.status==='gate_conflict'?'<p class="status-note">The scoring step challenges the relevance decision; the grade is withheld.</p>':''}${a.adjudication_summary?`<div class="label">Adjudication explanation</div><p>${esc(a.adjudication_summary)}</p>`:''}${a.order_check?`<details><summary>Assessment-order check: ${a.order_check.stable===true?'same decision':a.order_check.stable===false?'changed decision':'unresolved'}</summary><p>Reversed order: ${esc(a.order_check.reversed_relevance||'No decision')} ${a.order_check.reversed_score!==null?' / '+a.order_check.reversed_score:''}</p><p>${esc(a.order_check.reversed_explanation)}</p></details>`:''}${quoteBlock(preferredQuote(c,'project',a),'Project evidence cited')}${quoteBlock(preferredQuote(c,'cpf',a),'CPF evidence cited')}${(a.citations||[]).length>2?`<details class="all-citations"><summary>All source quotations (${a.citations.length})</summary>${a.citations.map(q=>quoteBlock(q)).join('')}</details>`:''}${typeof a.probability_relevant==='number'?`<p class="notes">Relevant probability: ${(100*a.probability_relevant).toFixed(2)}%</p>`:''}</article>`;
}
function workflowExample(c,open=false){
 if(!c)return '';
 const f=ans(c,'final'),j=ans(c,'judge'),triggers=j?.triggers||[];
 return `<details class="worked-case" ${open?'open':''}><summary><span><span class="case-caption">${esc(c.country)} · ${esc(c.project_id)}</span><strong>${esc(c.outcome_name)}</strong></span><span>${badge(f)}</span></summary><div class="worked-body"><h3>${esc(c.project_name)}</h3><div class="flow-stage-title">Inputs and organised evidence</div><div class="flow-evidence"><div><span class="label">Extracted project activity</span><p>${esc(activityFor(c))}</p>${quoteBlock(preferredQuote(c,'project'))}</div><div><span class="label">CPF outcome and pathway</span><p>${esc(D.outcomes[c.cpf_ref].outcome?.description_short||c.outcome_name)}</p>${quoteBlock(preferredQuote(c,'cpf'))}</div></div><div class="flow-connector" aria-hidden="true">↓</div><div class="flow-stage-title">Independent assessments</div><div class="flow-assessments">${assessmentPanel(c,'a')}${assessmentPanel(c,'b')}</div><div class="flow-connector" aria-hidden="true">↓</div><div class="flow-gate"><div><span class="label">Review gate</span><h3>${j?'Review needed':'Retain agreement'}</h3></div><p>${j?triggers.map(t=>esc(triggerNames[t]||t.replaceAll('_',' '))).join(' · '):'Both assessors agree on relevance and grade, and no additional review rule is triggered.'}</p></div><div class="flow-connector" aria-hidden="true">↓</div><section class="flow-final"><div><span class="label">${j?'Model C · final review':'Workflow result · agreement retained'}</span><div class="final-verdict">${badge(f)}</div></div><p>${esc(j?adjudication(c):f.relevance_justification)}</p>${j?`<details><summary>Final score justification and cited support</summary><p>${esc(f.score_justification||f.relevance_justification)}</p>${quoteBlock(preferredQuote(c,'project',f))}${quoteBlock(preferredQuote(c,'cpf',f))}</details>`:'<p class="notes">The result retains both assessors’ justifications and citation sets.</p>'}</section>${ans(c,'haiku_judge')?`<details class="alternative-judge"><summary>Alternative assessment: Haiku as judge</summary>${assessmentPanel(c,'haiku_judge',{full:true})}</details>`:''}<button class="button" data-open="${c.case_id}">Compare all models and original sources</button></div></details>`;
}
function workflowExamples(keys,title,rows=null){
 let list=keys.map(caseByType).filter(Boolean);if(rows){list=list.filter(c=>rows.some(x=>x.case_id===c.case_id));if(!list.length)list=diverseCases(rows.filter(c=>ans(c,'final')),2);}
 if(!list.length)return '';
 return `<section class="workflow-examples"><h2>${esc(title)}</h2><p class="panel-sub">Follow the recorded evidence, independent decisions and review outcome for each case.</p>${list.map((c,i)=>workflowExample(c,i===0)).join('')}</section>`;
}
function configuration(){
 const p=D.presentation?.methodology;if(!p)return '';
 return `<article class="panel configuration-panel"><h2>Assessment roles and model configuration</h2><div class="table-scroll"><table class="small-table configuration-table"><thead><tr><th>Role</th><th>Model</th><th>Reasoning / thinking</th><th>Maximum output tokens</th></tr></thead><tbody>${[['assessor_a','Model A · independent assessor'],['assessor_b','Model B · independent assessor'],['judge','Model C · adjudicator']].map(([key,label])=>{const c=p.models[key];return `<tr><td>${label}</td><td>${esc(c.model)}</td><td>${esc(c.settings.reasoning_effort||c.settings.thinking_level||'Model default')}</td><td>${c.max_output_tokens.toLocaleString()}</td></tr>`;}).join('')}</tbody></table></div><div class="role-summary"><p><strong>Models A and B:</strong> development economists and project-evaluation specialists who assess documented activities and plausible outcome contributions independently.</p><p><strong>Model C:</strong> a senior development economist and independent adjudicator who checks the sources and resolves selected differences.</p></div><h3>Selected prompt excerpts</h3><div class="prompt-excerpts">${p.prompt_excerpts.map(q=>`<div><span class="label">${esc(q.label)}</span><blockquote>${esc(q.text)}</blockquote></div>`).join('')}</div><p class="notes">Structured JSON records relevance, a conditional 0–5 grade, justification and source quotations. Output-token values are configured limits from the saved evaluation protocol.</p></article>`;
}
function detailedFindings(rows){
 const rr=rows.filter(c=>ans(c,'a')&&ans(c,'b')),different=rr.filter(c=>ans(c,'a').relevance!==ans(c,'b').relevance);
 const both=rr.filter(c=>ans(c,'a').relevance===ans(c,'b').relevance&&ans(c,'a').relevance==='Relevant');
 const gaps=both.map(c=>Math.abs(ans(c,'a').score-ans(c,'b').score));
 const judged=rr.filter(c=>ans(c,'judge')),matchA=judged.filter(c=>compactResult(ans(c,'final'))===compactResult(ans(c,'a'))).length,matchB=judged.filter(c=>compactResult(ans(c,'final'))===compactResult(ans(c,'b'))).length;
 const neither=judged.filter(c=>compactResult(ans(c,'final'))!==compactResult(ans(c,'a'))&&compactResult(ans(c,'final'))!==compactResult(ans(c,'b'))).length;
 const c1=caseByType('broad_outcome'),c2=caseByType('weak_boundary'),c3=caseByType('unsupported_scope'),c4=caseByType('withheld');
 function evidenceExample(c){if(!c||!rows.some(x=>x.case_id===c.case_id))return '';return `<div class="finding-case"><div class="case-caption">${esc(c.country)} · ${esc(c.project_id)} · ${esc(c.outcome_name)}</div><div class="label">Recorded judge explanation; assessments anonymised as X/Y</div><p>${esc(adjudication(c)||ans(c,'haiku')?.score_justification||'')}</p><button class="text-button" data-open="${c.case_id}">Read model justifications and evidence</button></div>`;}
 return `<section class="detailed-findings"><h2>What explains the differences?</h2><p class="panel-sub">Model A: ${esc(model('a').name)}. Model B: ${esc(model('b').name)}. Model C: ${esc(model('judge').name)}.</p><div class="detail-findings-grid"><article class="panel"><div class="eyebrow">RELEVANCE BOUNDARY</div><h3>A broad outcome can have several valid pathways</h3><p>Models A and B disagree on relevance in <strong>${different.length} of ${rr.length}</strong> pairs. The judge retains Relevant in <strong>${different.filter(c=>ans(c,'final').relevance==='Relevant').length}</strong> of those cases. Recorded explanations often distinguish a narrow sector interpretation from a specific contribution to one part of the CPF outcome.</p>${evidenceExample(c1)}</article><article class="panel"><div class="eyebrow">GRADE BOUNDARIES</div><h3>Agreement on relevance still leaves strength to assess</h3><p>Among the <strong>${both.length}</strong> pairs both assessors label Relevant, <strong>${gaps.filter(g=>g>0).length}</strong> have different grades: ${gaps.filter(g=>g===1).length} differ by one point and ${gaps.filter(g=>g>=2).length} differ by at least two. The explanations distinguish incidental features, planned enabling benefits and core contributions.</p>${evidenceExample(c2)}</article><article class="panel"><div class="eyebrow">SOURCE SCOPE</div><h3>A plausible benefit must match the documented design</h3><p>Specific activities and target populations determine whether the proposed CPF connection is supported. In the urban-development example, the judge rejects a connection that depends on unconfirmed urban targeting.</p>${evidenceExample(c3)}</article><article class="panel"><div class="eyebrow">FINAL REVIEW</div><h3>The judge resolves the case rather than averaging grades</h3><p>Of <strong>${judged.length}</strong> reviewed cases, the final label and grade match Model A in ${matchA}, Model B in ${matchB}, and differ from both in ${neither}. The result preserves a source-supported explanation of the selected boundary.</p>${evidenceExample(c4)}${rows.some(x=>x.case_id===c4?.case_id)?`<p class="notes">In the Liberia learning-poverty case, Haiku’s scoring step withholds its grade while the original A/B judge supports Relevant/2 through the CPF’s vocational-training pathway. Both results remain visible.</p>`:''}</article></div></section>`;
}

function coverage(rows,ms){
 return `<article class="panel coverage-panel"><div class="panel-head"><div><h2>Model results at a glance</h2><p class="panel-sub">One saved assessment per project–outcome pair. Counts follow the selected sample and filters.</p></div></div><div class="table-scroll"><table class="small-table coverage-table"><thead><tr><th>Model</th><th>Available</th><th>Relevant</th><th>Irrelevant</th><th>No binary decision</th><th>Graded</th><th>Grade withheld</th></tr></thead><tbody>${ms.map(m=>{
 const answers=rows.map(c=>ans(c,m.key)).filter(Boolean),relevant=answers.filter(a=>a.relevance==='Relevant').length,irrelevant=answers.filter(a=>a.relevance==='Irrelevant').length,graded=answers.filter(numeric).length;
 const role=m.kind==='relevance_only'?'Binary classifier':m.kind==='judge'?'Conditional reviewer':m.kind==='workflow'?'A/B workflow outcome':m.key==='legacy'?'Gemini 2.5 Flash pipeline':'Independent assessment';
 return `<tr><td><span class="model-table-name" style="--color:${m.color}"><i class="swatch"></i>${esc(m.name)}</span><span class="coverage-role">${role}</span></td><td>${answers.length} / ${rows.length}</td><td>${relevant}</td><td>${irrelevant}</td><td>${answers.filter(a=>!binary(a)).length}</td><td>${m.kind==='relevance_only'?'Not applicable':graded}</td><td>${m.kind==='relevance_only'?'Not applicable':relevant-graded}</td></tr>`;
 }).join('')}</tbody></table></div><p class="notes">The Gemini 2.5 Flash pipeline covers 101 of the 105 pairs. Microsoft Decision-1.1 provides binary labels and probabilities. Later generative assessments also provide conditional grades and source-supported explanations.</p></article>`;
}

function judgePilotPanel(rows){
 if(!D.judge_comparison)return '';
 const rr=rows.filter(c=>ans(c,'haiku_judge'));if(!rr.length)return '';
 const ms=[{...model('judge'),name:model('judge').name+' · judge'},{...model('haiku'),name:model('haiku').name+' · assessor'},model('haiku_judge')];
 const terraBinary=rr.filter(c=>binary(ans(c,'haiku_judge'))&&binary(ans(c,'judge')));
 const terraSameBinary=terraBinary.filter(c=>ans(c,'haiku_judge').relevance===ans(c,'judge').relevance).length;
 const stable=rr.filter(c=>ans(c,'haiku_judge').order_check?.stable===true).length;
 const orderComparable=rr.filter(c=>typeof ans(c,'haiku_judge').order_check?.stable==='boolean').length;
 const comparable=k=>rr.filter(c=>[ans(c,'haiku_judge'),ans(c,k)].every(a=>binary(a)&&(a.relevance==='Irrelevant'||numeric(a))));
 const terraPairs=comparable('judge'),ownPairs=comparable('haiku');
 const terraSame=terraPairs.filter(c=>compactResult(ans(c,'haiku_judge'))===compactResult(ans(c,'judge'))).length;
 const ownSame=ownPairs.filter(c=>compactResult(ans(c,'haiku_judge'))===compactResult(ans(c,'haiku'))).length;
 const rc=ms.map(m=>['Relevant','Irrelevant'].map(label=>rr.filter(c=>ans(c,m.key)?.relevance===label).length));
 return `<article class="panel judge-pilot-panel"><div class="eyebrow">PAIRED JUDGE COMPARISON</div><h2>Haiku as an alternative judge</h2><p class="panel-sub">${rr.length} selected disagreement cases in this view · 12 cases in the pilot · two assessment orders per case</p><p>Claude Haiku 5.5 reviews the same original sources and fixed anonymous A/B assessments as GPT-5.6 Terra. Its earlier independent assessment is shown alongside the judge outputs.</p><div class="judge-pilot-metrics">${metric('Same relevance as Terra',terraSameBinary+' / '+terraBinary.length,'Binary decision')}${metric('Same relevance and grade as Terra',terraSame+' / '+terraPairs.length,'Exact relevance and grade')}${metric('Same as its own assessment',ownSame+' / '+ownPairs.length,'Exact relevance and grade')}${metric('Stable when order is reversed',stable+' / '+orderComparable,'Exact relevance and grade')}</div><div class="judge-pilot-grid"><div>${bars(['Relevant','Irrelevant'],ms,rc,'Relevance decisions on the same selected judge-pilot cases')}<p class="notes">The bars use the original assessment order. The order check compares the original and reversed presentations.</p></div><div class="table-scroll"><table class="small-table judge-pilot-table"><thead><tr><th>Project / CPF outcome</th><th>Terra judge</th><th>Haiku assessor</th><th>Haiku judge</th><th>Order check</th></tr></thead><tbody>${rr.map(c=>`<tr><td><button class="project-link" data-open="${c.case_id}">${esc(c.country)} · ${esc(c.project_id)}</button><div>${esc(c.outcome_name)}</div></td><td>${badge(ans(c,'judge'))}</td><td>${badge(ans(c,'haiku'))}</td><td>${badge(ans(c,'haiku_judge'))}</td><td>${ans(c,'haiku_judge').order_check.stable===true?'Same decision':ans(c,'haiku_judge').order_check.stable===false?'Changed decision':'Unresolved'}</td></tr>`).join('')}</tbody></table></div></div><p class="notes">The pilot covers six relevance disagreements and six grade disagreements. The ${D.judge_comparison.judgments} validated judgments required ${D.judge_comparison.api_calls} API calls, including ${D.judge_comparison.correction_calls} corrections for responses that failed structure or source checks. Haiku’s judge outputs are retained as an alternative assessment; the original workflow decisions remain identifiable.</p></article>`;
}
function judgePilotMethod(){
 if(!D.judge_comparison)return '';
 return `<article class="panel judge-pilot-method"><h2>Alternative-judge test: Claude Haiku 5.5</h2><p>Twelve fixed disagreement cases are evaluated using the original judge persona, rubric, source texts and anonymous assessor answers. Each case is presented twice, exchanging the X/Y assessment positions. The original-order judgment is used in the comparison; the reversed presentation checks order sensitivity.</p><div class="method-facts"><span>Role: independent adjudicator</span><span>Reasoning: model default</span><span>Output limit: 32,768 tokens</span><span>24 judgments on 12 cases</span><span>Schema corrections: up to 3</span></div><p>Haiku’s previous independent result is kept separate. It was produced from the project and CPF inputs without the competing A/B answers.</p></article>`;
}

function sankeyState(c,key,mode){
 const a=ans(c,key);
 if(!binary(a))return null;
 if(a.relevance==='Irrelevant')return 'Irrelevant';
 return mode==='relevance'?'Relevant':numeric(a)?String(a.score):null;
}
function sankeyData(rows,keys,mode){
 const groups=new Map(),included=[];
 const categories=mode==='relevance'?['Relevant','Irrelevant']:['Irrelevant','0','1','2','3','4','5'];
 for(const c of rows){
  const states=keys.map(k=>sankeyState(c,k,mode));
  if(states.some(x=>x===null))continue;
  included.push(c);const key=states.join('|');
  if(!groups.has(key))groups.set(key,{key,states,count:0,cases:[]});
  const g=groups.get(key);g.count++;g.cases.push(c.case_id);
 }
 const routes=[...groups.values()].sort((a,b)=>{
  for(let i=0;i<3;i++){const d=categories.indexOf(a.states[i])-categories.indexOf(b.states[i]);if(d)return d;}return 0;
 });
 return {categories,routes,included,total:rows.length};
}
const sankeyLabel=(value,mode)=>mode==='strength'&&value!=='Irrelevant'?`${value} · ${gradeNames[Number(value)]}`:value;
const assessmentName=m=>m.kind==='judge'&&!/judge/i.test(m.name)?m.name+' · judge':m.name;
function sankeyCases(rows,keys,mode,route){
 const data=sankeyData(rows,keys,mode),group=data.routes.find(g=>g.key===route);
 if(!group)return '<p class="sankey-help">Select a band to explore its projects, CPF outcomes, model explanations and source quotations.</p>';
 const members=new Set(group.cases);
 return `<div class="sankey-selection"><h3>${group.count} matching project–outcome ${group.count===1?'pair':'pairs'}</h3><div class="sankey-route-summary">${keys.map((k,i)=>`<div style="--color:${model(k).color}"><span>${esc(assessmentName(model(k)))}</span><strong>${esc(sankeyLabel(group.states[i],mode))}</strong></div>`).join('')}</div><div class="sankey-case-list">${rows.filter(c=>members.has(c.case_id)).map(c=>`<button class="sankey-case" data-open="${c.case_id}"><span>${esc(c.country)} · ${esc(c.project_id)}</span><strong>${esc(c.outcome_name)}</strong><span>${esc(c.project_name)}</span></button>`).join('')}</div></div>`;
}
function sankeySVG(data,keys,mode){
 const W=1160,H=560,top=105,plotH=407,gap=19,nodeW=18,xs=[155,555,955];
 const counts=keys.map((_,i)=>new Map(data.categories.map(s=>[s,data.routes.filter(g=>g.states[i]===s).reduce((n,g)=>n+g.count,0)])));
 const maxNodes=Math.max(...counts.map(c=>[...c.values()].filter(Boolean).length));
 const scale=(plotH-gap*(maxNodes-1))/data.included.length;
 const nodes=counts.map((values,i)=>{
  const present=[...values].filter(([,n])=>n),height=data.included.length*scale+gap*(present.length-1);
  let y=top+(plotH-height)/2;
  return new Map(present.map(([state,count])=>{const n={state,count,x:xs[i],y,height:count*scale,offset:0};y+=n.height+gap;return [state,n];}));
 });
 const routes=data.routes.map(g=>({...g,y:[]}));
 for(let i=0;i<3;i++)for(const g of routes){const n=nodes[i].get(g.states[i]);g.y[i]=n.y+n.offset;n.offset+=g.count*scale;}
 const band=(x0,y0,x1,y1,h)=>{const mid=(x0+x1)/2;return `M${x0},${y0} C${mid},${y0} ${mid},${y1} ${x1},${y1} L${x1},${y1+h} C${mid},${y1+h} ${mid},${y0+h} ${x0},${y0+h} Z`;};
 let svg=`<svg class="sankey-svg" viewBox="0 0 ${W} ${H}" role="group" aria-labelledby="sankey-title sankey-description"><title id="sankey-title">Three-model assessment Sankey</title><desc id="sankey-description">${data.included.length} matched project–outcome pairs. Each band connects the same cases across three model assessments. Band width represents the number of pairs. Select a band to inspect its cases.</desc><defs>${[0,1].map(i=>`<linearGradient id="sankey-gradient-${i}" gradientUnits="userSpaceOnUse" x1="${xs[i]}" x2="${xs[i+1]}"><stop stop-color="${model(keys[i]).color}"/><stop offset="1" stop-color="${model(keys[i+1]).color}"/></linearGradient>`).join('')}</defs>`;
 svg+=keys.map((k,i)=>`<text class="sankey-column-name" x="${xs[i]+nodeW/2}" y="30" text-anchor="middle" style="fill:${model(k).color}">${esc(assessmentName(model(k)))}</text><text class="sankey-column-total" x="${xs[i]+nodeW/2}" y="55" text-anchor="middle">${data.included.length} matched pairs</text>`).join('');
 svg+=routes.map(g=>`<g class="sankey-route${S.sankeyRoute===g.key?' selected':''}" data-sankey-route="${g.key}" data-count="${g.count}" tabindex="0" role="button" aria-label="${esc(keys.map((k,i)=>assessmentName(model(k))+': '+sankeyLabel(g.states[i],mode)).join('; '))}; ${g.count} pairs"><title>${esc(keys.map((k,i)=>assessmentName(model(k))+': '+sankeyLabel(g.states[i],mode)).join('\n'))}\n${g.count} pairs (${pct(g.count,data.included.length)})</title>${[0,1].map(i=>`<path d="${band(xs[i]+nodeW,g.y[i],xs[i+1],g.y[i+1],g.count*scale)}" fill="url(#sankey-gradient-${i})"/>`).join('')}</g>`).join('');
 svg+=nodes.map((column,i)=>[...column.values()].map(n=>{
  const labelX=i===0?n.x-12:n.x+nodeW+12,anchor=i===0?'end':'start';
  return `<g class="sankey-node" data-column="${i}" data-state="${n.state}" data-count="${n.count}"><rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${n.height}" rx="2" fill="${model(keys[i]).color}"/><text x="${labelX}" y="${n.y+n.height/2}" text-anchor="${anchor}" dominant-baseline="middle">${esc(sankeyLabel(n.state,mode))}<tspan class="sankey-node-count"> · ${n.count}</tspan></text></g>`;
 }).join('')).join('');
 return svg+'</svg>';
}
function sankeyPanel(rows){
 const available=D.models.filter(m=>m.kind!=='workflow');
 const valid=[...new Set([...S.sankeyModels,'a','b','haiku',...available.map(m=>m.key)])].filter(k=>available.some(m=>m.key===k));
 S.sankeyModels=valid.slice(0,3);
 if(S.sankeyModels.length!==3)return '';
 const keys=S.sankeyModels,mode=S.sankeyMode,data=sankeyData(rows,keys,mode);
 const unsupported=mode==='strength'?keys.filter(k=>model(k).kind==='relevance_only'):[];
 const selectors=keys.map((key,i)=>`<label><span>Assessment ${i+1}</span><select data-sankey-model="${i}" aria-label="Sankey assessment ${i+1}">${available.map(m=>`<option value="${m.key}" ${m.key===key?'selected':''} ${m.key!==key&&keys.includes(m.key)?'disabled':''}>${esc(assessmentName(m))}</option>`).join('')}</select></label>`).join('');
 let body;
 if(unsupported.length)body=`<p class="clear-note">${unsupported.map(k=>esc(model(k).name)).join(', ')} provides relevance labels only. Choose Relevance labels or select a model with strength grades.</p>`;
 else if(!data.included.length)body='<p class="empty">No cases have all three required assessments under the current filters.</p>';
 else body=`<p class="sankey-coverage"><strong>${data.included.length} / ${rows.length}</strong> filtered pairs have ${mode==='strength'?'a binary decision and, where Relevant, a grade':'a binary relevance decision'} from all three selected models.${rows.length!==data.included.length?` ${rows.length-data.included.length} ${rows.length-data.included.length===1?'pair is':'pairs are'} excluded because an assessment is missing, undecided${mode==='strength'?' or has a withheld grade':''}.`:''}</p><div class="sankey-scroll">${sankeySVG(data,keys,mode)}</div><div id="sankey-detail" aria-live="polite">${sankeyCases(rows,keys,mode,S.sankeyRoute)}</div>`;
 return `<article class="panel sankey-panel" id="model-sankey"><h2>Follow cases across three models</h2><p class="panel-sub">Each band follows the same project–outcome pairs across the three selected assessments. Its width shows how many pairs share that combination of answers.</p><div class="sankey-controls">${selectors}<label><span>Compare</span><select id="sankey-mode"><option value="relevance" ${mode==='relevance'?'selected':''}>Relevance labels</option><option value="strength" ${mode==='strength'?'selected':''}>Relevance and strength · 0–5</option></select></label></div>${body}<p class="notes">Irrelevant is separate from Relevant/0 (Minimal). Choosing a conditional judge limits the chart to cases that judge reviewed. Model colours match the other charts.</p></article>`;
}
function bindSankey(){
 $$('[data-sankey-model]').forEach(s=>s.onchange=()=>{S.sankeyModels[Number(s.dataset.sankeyModel)]=s.value;S.sankeyRoute=null;render();});
 $('#sankey-mode')?.addEventListener('change',e=>{S.sankeyMode=e.target.value;S.sankeyRoute=null;render();});
 function highlight(key){const svg=$('.sankey-svg');if(!svg)return;svg.classList.toggle('is-highlighting',!!key);$$('[data-sankey-route]').forEach(g=>g.classList.toggle('active',g.dataset.sankeyRoute===key));}
 $$('[data-sankey-route]').forEach(g=>{
  const activate=()=>{S.sankeyRoute=g.dataset.sankeyRoute;$('#sankey-detail').innerHTML=sankeyCases(cases(),S.sankeyModels,S.sankeyMode,S.sankeyRoute);$$('[data-sankey-route]').forEach(n=>n.classList.toggle('selected',n===g));$$('#sankey-detail [data-open]').forEach(b=>b.onclick=()=>openCase(b.dataset.open,S.sankeyModels));};
  g.onmouseenter=()=>highlight(g.dataset.sankeyRoute);g.onmouseleave=()=>highlight(null);g.onfocus=()=>highlight(g.dataset.sankeyRoute);g.onblur=()=>highlight(null);g.onclick=activate;
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}};
 });
}

function overview(rows){
 const ms=selected(),rd=rows.filter(c=>stats(c).relevanceDiff).length,sd=rows.filter(c=>stats(c).scoreDiff).length,j=rows.filter(c=>ans(c,'judge')).length;
 let out=`<div class="metrics">${metric('Project–outcome pairs',rows.length,`${new Set(rows.map(c=>c.project_ref)).size} projects · ${new Set(rows.map(c=>c.iso3)).size} countries`)}${metric('Relevance differs',rd,`${pct(rd,rows.length)} of filtered pairs · selected models`)}${metric('Grades differ',sd,'At least two Relevant grades available')}${metric('A/B cases reviewed',j,`${pct(j,rows.length)} of filtered pairs`)}</div>`;
 const rc=ms.map(m=>['Relevant','Irrelevant'].map(label=>rows.filter(c=>ans(c,m.key)?.relevance===label).length));
 const missing=ms.map((m,i)=>({name:m.name,n:rows.length-rc[i].reduce((a,b)=>a+b,0)})).filter(x=>x.n);
 const scored=ms.filter(m=>m.kind!=='relevance_only');
 const scoreRows=S.common&&scored.length?rows.filter(c=>scored.every(m=>numeric(ans(c,m.key)))):rows;
 const cats=S.common?['0','1','2','3','4','5']:['Irrelevant','0','1','2','3','4','5'];
 const sc=scored.map(m=>cats.map(label=>scoreRows.filter(c=>state(ans(c,m.key))===label).length));
 out+=`<div class="chart-grid"><article class="panel"><h2>Relevant or irrelevant?</h2><p class="panel-sub">${rows.length} filtered pairs · counts by model</p>${bars(['Relevant','Irrelevant'],ms,rc,'Binary relevance distribution across selected models')}<p class="chart-note">${missing.length?missing.map(x=>`${esc(x.name)}: ${x.n} missing or undecided.`).join(' '):'Every selected model has a binary decision for this sample.'}</p><p class="chart-note" id="decision-trial-note">GPT-6 Luna Decisions was tested on the same projects, source texts and relevance criteria. Its relevance results differed substantially from the other models; the trial is excluded from this comparison pending further review.</p></article><article class="panel"><div class="panel-head"><div><h2>Contribution strength</h2><p class="panel-sub">${S.common?`${scoreRows.length} pairs Relevant and graded under every selected scoring model`:'Conditional 0–5 grades; Irrelevant remains a separate category'}</p></div><label class="small"><input id="common-toggle" type="checkbox" ${S.common?'checked':''}> Common Relevant only</label></div>${bars(cats,scored,sc,'Contribution-strength distributions across selected scoring models')}<p class="chart-note" id="strength-method-note">Gemini 2.5 Flash used a different rubric and settings. The other scored models used the same revised rubric and source inputs.</p><p class="chart-note">Gemini 2.5 Flash: 0 means Irrelevant; later Relevant/0 means Minimal. Microsoft Decision-1.1 has no strength grades. Missing decisions and withheld grades are excluded from these bars.</p></article></div>`;
 out+=sankeyPanel(rows);
 out+=`<details class="coverage-details"><summary>Model result counts and coverage</summary>${coverage(rows,ms)}</details>`;
 out+=`<article class="panel findings-panel"><h2>Findings in this sample</h2><div class="findings-grid">${findings(rows,ms)}</div><button class="text-button" data-go="examples">Explore the cases behind these differences</button></article>`;
 out+=detailedFindings(rows)+judgePilotPanel(rows);
 out+=`<article class="panel"><h2>Relevance agreement between models</h2><p class="panel-sub">Exact binary-label agreement. Each cell uses only pairs answered by both models and shows its own denominator.</p>${agreement(rows,ms)}</article>`;
 return out;
}
function agreement(rows,ms){if(ms.length<2)return '<p class="empty">Select at least two models.</p>';return `<div class="table-scroll"><table class="small-table"><thead><tr><th>Model</th>${ms.map(m=>`<th title="${esc(m.name)}">${esc(m.name)}</th>`).join('')}</tr></thead><tbody>${ms.map(a=>`<tr><td>${esc(a.name)}</td>${ms.map(b=>{if(a.key===b.key)return '<td class="muted">—</td>';const rr=rows.filter(c=>binary(ans(c,a.key))&&binary(ans(c,b.key))),same=rr.filter(c=>ans(c,a.key).relevance===ans(c,b.key).relevance).length;return `<td class="pair-cell" style="background:rgba(8,127,140,${rr.length?.03+.16*same/rr.length:0})">${pct(same,rr.length)}<div class="small muted">${same} / ${rr.length}</div></td>`;}).join('')}</tr>`).join('')}</tbody></table></div>`;}
function findings(rows,ms){
 if(!rows.length)return '<p class="empty">No matching cases.</p>';
 const allAnswered=rows.filter(c=>ms.every(m=>binary(ans(c,m.key))));
 const rates=ms.map(m=>({name:m.name,n:allAnswered.filter(c=>ans(c,m.key).relevance==='Relevant').length})).sort((a,b)=>a.n-b.n);
 const scored=ms.filter(m=>m.kind!=='relevance_only'),common=scored.length>=2?rows.filter(c=>scored.every(m=>numeric(ans(c,m.key)))):[];
 const spread=common.filter(c=>new Set(scored.map(m=>ans(c,m.key).score)).size>1).length;
 const judged=rows.filter(c=>ans(c,'judge'));
 const scoreTriggers=judged.filter(c=>ans(c,'judge').triggers?.includes('score_disagreement')).length;
 const relevanceTriggers=judged.filter(c=>ans(c,'judge').triggers?.includes('relevance_disagreement')).length;
 return `<div class="finding"><span class="finding-label">Relevance boundaries</span><strong>${allAnswered.length&&rates.length?`${rates[0].n}–${rates.at(-1).n}`:'—'}</strong><p>${allAnswered.length&&rates.length?`Relevant decisions across the ${allAnswered.length} pairs answered by every selected model. ${esc(rates[0].name)} returns ${rates[0].n}; ${esc(rates.at(-1).name)} returns ${rates.at(-1).n}.`:'Select at least two models with common answered cases to compare relevance boundaries.'}</p></div>
 <div class="finding"><span class="finding-label">Strength is a separate judgment</span><strong>${spread} / ${common.length}</strong><p>Common Relevant pairs receive different grades. The denominator contains only pairs with a numeric grade under every selected scoring model.</p></div>
 <div class="finding"><span class="finding-label">What prompted review</span><strong>${judged.length} / ${rows.length}</strong><p>A/B workflow cases went to the judge. ${scoreTriggers} include a grade disagreement; ${relevanceTriggers} include a relevance disagreement. Reasons can overlap.</p></div>
 <p class="notes findings-footnote">Agreement percentages use the displayed matched cases. Individual comparisons connect the decisions to financed activities, CPF pathways and supporting quotations.</p>`;
}
function caseTable(rows){
 const size=15,pages=Math.max(1,Math.ceil(rows.length/size));S.tablePage=Math.min(S.tablePage,pages-1);
 const visible=rows.slice(S.tablePage*size,(S.tablePage+1)*size),ms=selected();
 return `<article class="panel case-panel"><div class="panel-head"><div><h2>Project–outcome comparison <span class="pill-count">${rows.length} cases</span></h2><p class="panel-sub">Each row is one project and one CPF outcome. Expand a row for parallel model justifications and cited evidence.</p></div></div><div class="table-scroll"><table class="case-table"><thead><tr><th>Project</th><th>Country / CPF outcome</th>${ms.map(m=>`<th style="border-top:3px solid ${m.color}">${esc(m.name)}</th>`).join('')}<th>Workflow result</th><th>Evidence and explanations</th></tr></thead><tbody>${visible.map(c=>`<tr><td><button class="project-link" data-open="${c.case_id}">${esc(c.project_id)}</button><div class="project-name">${esc(c.project_name)}</div></td><td><div class="small muted">${esc(c.country)}</div><div class="outcome-title">${esc(c.outcome_name)}</div></td>${ms.map(m=>`<td class="model-result">${badge(ans(c,m.key))}</td>`).join('')}<td>${badge(ans(c,'final'))}<div class="small muted">${ans(c,'judge')?'Adjudicated':'Agreement retained'}</div>${ans(c,'haiku_judge')?`<div class="alternative-verdict"><span>Haiku judge</span>${badge(ans(c,'haiku_judge'))}</div>`:''}</td><td><button class="button" data-expand="${c.case_id}" aria-expanded="false">Compare explanations</button></td></tr><tr class="expanded-result-row" id="row-${c.case_id}" hidden><td colspan="${ms.length+4}"><div class="expanded-heading"><h3>${esc(c.project_name)} · ${esc(c.outcome_name)}</h3><button class="text-button" data-open="${c.case_id}">Original texts and full evidence packets</button></div><div class="comparison-lane">${ms.map(m=>assessmentPanel(c,m.key,{full:true})).join('')}${!S.models.has('final')?assessmentPanel(c,'final',{full:true}):''}${!S.models.has('haiku_judge')&&ans(c,'haiku_judge')?assessmentPanel(c,'haiku_judge',{full:true}):''}</div></td></tr>`).join('')||`<tr><td colspan="${ms.length+4}" class="empty">No matching cases.</td></tr>`}</tbody></table></div><div class="pager"><span>${rows.length?`${S.tablePage*size+1}–${Math.min(rows.length,(S.tablePage+1)*size)}`:'0'} of ${rows.length} cases</span><div class="pager-controls"><button class="button" data-table-page="-1" ${S.tablePage===0?'disabled':''}>Previous</button><span>Page ${S.tablePage+1} / ${pages}</span><button class="button" data-table-page="1" ${S.tablePage+1>=pages?'disabled':''}>Next</button></div></div></article>`;
}
function micro(c){return `<div class="micro-results">${selected().map(m=>`<span class="micro-result" style="--color:${m.color}">${esc(m.name)}: ${esc(compactResult(ans(c,m.key)))}</span>`).join('')}</div>`;}
function exampleCard(c,key,label){
 if(!c)return `<article class="example-card empty-example"><div class="eyebrow">${esc(label)}</div><h3>No saved case at this level</h3><p>No result in the selected model and sample has this label or grade.</p></article>`;
 const a=ans(c,key)||{},quote=(a.citations||[]).find(q=>q.source_type==='project'&&q.quote);
 const triggers=key==='judge'?(a.triggers||[]).map(t=>t.replaceAll('_',' ')).join('; '):'';
 return `<article class="example-card"><div class="example-grade"><span class="eyebrow">${esc(label)}</span>${badge(a)}</div><div class="case-id">${esc(c.country)} · ${esc(c.project_id)}</div><div class="example-project">${esc(c.project_name)}</div><h3>${esc(c.outcome_name)}</h3>${triggers?`<p class="example-trigger">Review: ${esc(triggers)}</p>`:''}<p>${esc(short(a.score_justification||a.relevance_justification||a.explanation_availability,340))}</p>${quote?`<blockquote>${esc(quote.quote)}</blockquote>`:''}${micro(c)}<div class="example-final"><span>Workflow result</span>${badge(ans(c,'final'))}</div><details class="example-comparison"><summary>Compare model justifications and evidence</summary><div>${selected().map(m=>assessmentPanel(c,m.key)).join('')}${!S.models.has('haiku_judge')&&ans(c,'haiku_judge')?assessmentPanel(c,'haiku_judge'):''}</div></details><button class="button" data-open="${c.case_id}">Open sources and full assessments</button></article>`;
}
function diverseCases(candidates,limit){
 const picked=[],projects=new Set(),countries=new Set();
 for(const c of candidates){if(!countries.has(c.iso3)){picked.push(c);projects.add(c.project_ref);countries.add(c.iso3);}if(picked.length===limit)return picked;}
 for(const c of candidates){if(!projects.has(c.project_ref)){picked.push(c);projects.add(c.project_ref);}if(picked.length===limit)return picked;}
 for(const c of candidates){if(!picked.includes(c))picked.push(c);if(picked.length===limit)break;}
 return picked;
}
function examples(rows){
 if(!model(S.exampleModel))S.exampleModel='ergo';
 const k=S.exampleModel,ms=D.models.filter(m=>m.kind!=='judge'&&m.kind!=='workflow');
 const categories=k==='decision'?['Relevant','Irrelevant']:['Irrelevant','0','1','2','3','4','5'];
 const used=new Set();
 const reps=categories.map(cat=>{
  const candidates=rows.filter(c=>cat==='Relevant'?ans(c,k)?.relevance==='Relevant':state(ans(c,k))===cat).sort((a,b)=>{
   const support=c=>selected().filter(m=>cat==='Relevant'?ans(c,m.key)?.relevance==='Relevant':state(ans(c,m.key))===cat).length;
   return Number(used.has(a.project_ref))-Number(used.has(b.project_ref))||support(b)-support(a)||a.project_id.localeCompare(b.project_id);
  });
  const c=candidates[0];if(c)used.add(c.project_ref);
  return exampleCard(c,k,['Relevant','Irrelevant'].includes(cat)?cat:`Score ${cat} · ${gradeNames[+cat]}`);
 });
 const binaryDiff=diverseCases(rows.filter(c=>stats(c).relevanceDiff),3);
 const gradeDiff=diverseCases(rows.filter(c=>!stats(c).relevanceDiff&&stats(c).scoreDiff).sort((a,b)=>{
  const gap=c=>{const v=selected().map(m=>ans(c,m.key)).filter(numeric).map(a=>a.score);return Math.max(...v)-Math.min(...v);};return gap(b)-gap(a);
 }),3);
 const judged=diverseCases(rows.filter(c=>ans(c,'judge')).sort((a,b)=>Number(ans(b,'judge').triggers?.includes('relevance_disagreement'))-Number(ans(a,'judge').triggers?.includes('relevance_disagreement'))),3);
 const withheld=diverseCases(rows.filter(c=>selected().some(m=>m.kind!=='relevance_only'&&ans(c,m.key)?.relevance==='Relevant'&&!numeric(ans(c,m.key)))),2);
 function section(title,note,items,key,label){return `<h2>${title}</h2><p class="panel-sub">${note}</p><div class="example-grid">${items.map(c=>exampleCard(c,key,label)).join('')||'<p class="empty">No cases in this selection.</p>'}</div>`;}
 return workflowExamples(['broad_outcome','unsupported_scope','minimal'],'Worked decisions: evidence to outcome',rows)+`<h2>Cases across the relevance and strength scale</h2><div class="example-controls"><label for="example-model">View examples from</label><select id="example-model">${ms.map(m=>`<option value="${m.key}" ${m.key===k?'selected':''}>${esc(m.name)}</option>`).join('')}</select><span class="notes">Illustrative saved cases, chosen for label coverage and variety across projects.</span></div>${k==='decision'?'<div class="clear-note">Microsoft Decision-1.1 returns binary labels and probabilities. It does not return strength grades or written justifications.</div>':''}<div class="example-grid">${reps.join('')}</div>`+
 section('Where models agree','Selected models return the same relevance label and, where applicable, the same strength grade.',diverseCases(rows.filter(c=>stats(c).agree),3),k,'Agreement')+
 section('Where relevance differs','The selected models disagree on whether a specific project contribution is supported.',binaryDiff,k,'Relevance disagreement')+
 section('Relevant, with different strength grades','Selected models agree on relevance but assign different contribution grades.',gradeDiff,k,'Grade disagreement')+
 section('Cases reviewed by the judge','The original A/B workflow retained its trigger reasons and final adjudication.',judged,'judge','Final review')+
 (withheld.length?section('A Relevant case with a withheld grade','The relevance and scoring steps disagree. The grade remains empty for review.',withheld,'haiku','Grade withheld'):'');
}

const money=v=>typeof v!=='number'?'Not available':'$'+(v<.01?v.toFixed(5):v<1?v.toFixed(4):v.toFixed(2));

function costTable(rows){
 return `<div class="table-scroll"><table class="small-table cost-table"><thead><tr><th>Model</th><th>Projects analysed</th><th>Average estimated cost / project</th></tr></thead><tbody>${rows.map(r=>`<tr><td><strong>${esc(r.model)}</strong>${r.role==='Conditional judge'?'<span class="small muted"> · judge</span>':r.role==='Haiku judge pilot'?'<span class="small muted"> · judge pilot, two answer orders</span>':r.role==='Binary relevance'?'<span class="small muted"> · relevance only</span>':''}</td><td>${r.projects}</td><td>~${money(r.average_per_project_usd)}</td></tr>`).join('')}</tbody></table></div>`;
}


function experimentRate(n,d,color,label){
 if(!Number.isFinite(n)||!Number.isFinite(d)||d<=0)return '<span class="muted">Not available</span>';
 return `<div class="experiment-rate" aria-label="${esc(label)}: ${n} of ${d}, ${pct(n,d)}"><div class="experiment-rate-line"><div class="experiment-rate-plot"><span style="width:${Math.min(100,n/d*100)}%;background:${color}"></span></div><strong>${pct(n,d)}</strong></div><span class="experiment-count">${n} / ${d} comparable pairs</span></div>`;
}

function stabilityFigure(data){
 const saved=data.repeatability?.metrics||[],rows=[];
 for(const [key,name]of [['a','GPT-5.6 Luna'],['b','Gemini 3.8 Flash'],['final','A/B plus selective judge workflow']]){
  const r=saved.find(x=>x.model===name);if(!r)continue;
  rows.push({key,name:model(key)?.name||name,condition:key==='final'?'Complete workflow · unchanged-input repeat':'Unchanged-input repeat',relevance:r.same_relevance,relevanceN:r.pairs,decision:r.same_label_and_grade,decisionN:r.pairs});
 }
 for(const [key,condition]of [['haiku_repeat','Unchanged-input repeat'],['haiku_whitespace','Whitespace-only version vs original']]){
  const r=data[key];if(r)rows.push({key:'haiku',name:model('haiku')?.name||'Claude Haiku 5.5',condition,relevance:r.same_relevance,relevanceN:r.relevance_comparable,decision:r.same_label_and_grade,decisionN:r.decision_comparable});
 }
 if(!rows.length)return '';
 return `<figure class="panel experiment-figure stability-figure"><figcaption><h3>How often did decisions stay the same?</h3><p>Relevance labels were more stable than the complete relevance-and-score decision in these tests.</p></figcaption><div class="stability-chart"><div class="stability-head"><span>Model / test</span><span>Same relevance</span><span>Same relevance + score</span></div>${rows.map(r=>`<div class="stability-row"><div class="stability-label"><strong style="--color:${model(r.key)?.color||'#284553'}">${esc(r.name)}</strong><span>${esc(r.condition)}</span></div><div><span class="experiment-mobile-label">Same relevance</span>${experimentRate(r.relevance,r.relevanceN,model(r.key)?.color||'#284553','Same relevance')}</div><div><span class="experiment-mobile-label">Same relevance + score</span>${experimentRate(r.decision,r.decisionN,model(r.key)?.color||'#284553','Same relevance and score')}</div></div>`).join('')}</div><details class="experiment-details"><summary>Sample sizes and how to read this figure</summary><p>The GPT, Gemini and workflow repeats cover ${data.repeatability.scope.pairs} project–outcome pairs from ${data.repeatability.scope.projects} projects across ${data.repeatability.scope.countries} countries. Each Haiku test covers ${data.haiku_repeat?.cases||13} selected pairs from ${data.haiku_repeat?.projects||12} projects. A complete decision matches when relevance and, for Relevant cases, the numeric grade are unchanged. One original Haiku grade was withheld, leaving 12 comparable complete decisions.</p><p>The formatting test collapses whitespace in the original project and CPF text; all words, evidence packets, prompts and model settings are preserved. Matches are against the original assessment. Differences can also include normal variation between runs.</p>${data.haiku_whitespace?`<p>Against the separate unchanged-input Haiku repeat, the whitespace version matches relevance in <strong>${data.haiku_whitespace.same_relevance_vs_unchanged_repeat} / ${data.haiku_whitespace.relevance_comparable_vs_unchanged_repeat}</strong> pairs and the complete decision in <strong>${data.haiku_whitespace.same_decision_vs_unchanged_repeat} / ${data.haiku_whitespace.decision_comparable_vs_unchanged_repeat}</strong>.</p>`:''}</details></figure>`;
}

function decisionExamplesFigure(data){
 const sensitivity=data.prompt_sensitivity;if(!sensitivity?.conditions)return '';
 const variants=[['zero_shot','No examples'],['original_two_shot','Two labelled examples'],['example_order_reversed','Same examples, reversed order'],['alternative_relevant_example','Alternative relevant example'],['compact_project_examples','Compact examples']];
 const rows=variants.map(([key,name])=>({name,...sensitivity.conditions[key]})).filter(r=>Number.isFinite(r.Relevant));
 if(!rows.length)return '';
 return `<figure class="panel experiment-figure prompt-figure"><figcaption><h3>Decision-1.1: examples changed the relevance labels</h3><p>The same ${sensitivity.pairs} project–outcome pairs were assessed under five prompt conditions.</p></figcaption><div class="prompt-chart">${rows.map(r=>{const n=r.Relevant+r.Irrelevant;return `<div class="prompt-experiment-row"><div><strong>${esc(r.name)}</strong><span>${r.Relevant} Relevant · ${r.Irrelevant} Irrelevant</span></div>${experimentRate(r.Relevant,n,model('decision')?.color||'#D9952B','Relevant share among binary decisions')}</div>`;}).join('')}</div><p class="notes">Bars show the Relevant share among returned binary decisions. Each condition has 4 cases with no binary decision. Labels were unchanged across the two repetitions within each condition.</p><details class="experiment-details"><summary>Exact changes from the no-example condition</summary><div class="table-scroll"><table class="small-table experiment-table"><thead><tr><th>Prompt condition</th><th>Changed labels</th><th>Comparable pairs</th></tr></thead><tbody>${rows.filter(r=>r.versus_no_examples?.changed>0).map(r=>`<tr><td>${esc(r.name)}</td><td>${r.versus_no_examples.changed} (${pct(r.versus_no_examples.changed,r.versus_no_examples.both_assessed)})</td><td>${r.versus_no_examples.both_assessed}</td></tr>`).join('')}</tbody></table></div></details></figure>`;
}

function completedExperiments(data){
 const judge=D.judge_comparison,audit=D.presentation?.audit,scope=data.repeatability?.scope;
 if(!scope&&!data.haiku_repeat&&!judge)return '';
 const checks=[
  ['Cross-model comparison',`${D.cases.length} project–outcome pairs from ${Object.keys(D.projects).length} projects across ${D.summary.countries} countries. The legacy Gemini 2.5 Flash match covers ${D.cases.filter(c=>c.legacy).length} pairs.`],
  ...(audit?[['Source and output checks',`${audit.source_quote_checks.exact.toLocaleString()} model quotations match their source text. Saved output structure and country/project links were checked.`]]:[]),
  ['Checkpoint verification','Both new Haiku tests saved every API response to Databricks. Stored input, response and comparison records were verified against the local checkpoints.'],
  ['Cost estimates','Recorded token usage and retries were priced using the supplied mAI Factory rates; averages appear above.']
 ];
 return `<section class="completed-experiments" aria-labelledby="completed-experiments-title"><div class="experiments-heading"><span class="eyebrow">COMPLETED EXPERIMENTS</span><h2 id="completed-experiments-title">What the tests showed</h2><p>The saved tests examine repeatability, sensitivity to input formatting and examples, and the effect of changing the judge.</p></div>${stabilityFigure(data)}<div class="experiment-secondary-grid">${decisionExamplesFigure(data)}${judge?`<article class="panel experiment-figure judge-experiment"><span class="eyebrow">ALTERNATIVE JUDGE</span><h3>Haiku reviewed 12 disagreement cases</h3><p>The original GPT-5.6 Luna and Gemini 3.8 Flash assessments were held fixed. Haiku reviewed each case in both assessor orders.</p><div class="judge-experiment-results">${[['Same decision after reversing order',judge.order_check.same_label_and_grade,judge.order_check.comparable_cases],['Same relevance as GPT-5.6 Terra',judge.original_vs_terra.same_relevance,judge.original_vs_terra.binary_comparable],['Same relevance + score as GPT-5.6 Terra',judge.original_vs_terra.same_label_and_grade,judge.original_vs_terra.decision_comparable]].map(([label,n,d])=>`<div><strong>${pct(n,d)}</strong><span>${esc(label)}</span><span class="experiment-count">${n} / ${d} cases</span></div>`).join('')}</div><p class="notes">Six relevance disagreements and six score disagreements were selected. These percentages describe that diagnostic sample.</p><details class="experiment-details"><summary>Response and validation checks</summary><p>The pilot produced ${judge.judgments} valid judgments from ${judge.api_calls} API calls, including ${judge.correction_calls} correction calls for structure or source validation. All attempts were saved.</p></details></article>`:''}</div><details class="panel completed-checks"><summary>Other completed checks</summary><div class="table-scroll"><table class="small-table experiment-table"><thead><tr><th>Check</th><th>Completed work</th></tr></thead><tbody>${checks.map(([name,description])=>`<tr><td><strong>${esc(name)}</strong></td><td>${esc(description)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
}

function costPage(){
 const data=D.benchmarks;
 if(!data)return '<article class="panel"><h2>Cost estimate unavailable</h2></article>';
 const costs=[...data.comparison_costs.filter(r=>r.average_per_project_usd!==null),...data.judge_pilot_costs];
 return `<article class="panel benchmark-panel"><h2>Average estimated cost per project</h2><p>Based on ${Object.keys(D.projects).length} projects and ${D.cases.length} project–outcome pairs. Judge figures cover the reviewed projects.</p>${costTable(costs)}<p class="notes">USD estimates from recorded usage and the supplied mAI Factory rates, including retries. Gemini 3.8 Flash is partial; Gemini 2.5 Flash usage is unavailable.</p></article>${completedExperiments(data)}`;
}

function methodologyPage(){return `
<article class="panel method-figure-panel">
  <div class="panel-head"><div><h2>Evidence-led assessment with selective review</h2><p class="panel-sub">Model A and Model B assess independently. Model C reviews only the cases selected by the program’s review rules.</p></div></div>
  <figure class="method-figure">
    <div class="method-diagram-scroll" tabindex="0" aria-label="Methodology diagram; scroll horizontally on a small screen">
      <svg class="method-diagram" viewBox="0 0 1400 845" role="img" aria-labelledby="method-figure-title method-figure-desc">
        <title id="method-figure-title">Independent project–outcome assessment and selective adjudication</title>
        <desc id="method-figure-desc">Project and CPF texts feed organized evidence. Model A and Model B each decide Relevant or Irrelevant independently, and score Relevant cases from zero to five. A program checks whether review is needed. If no, retain the agreed decision and both explanations and citation sets. If yes, Model C reviews the sources and anonymous assessments to resolve the decision. Save the result, explanation and quotations.</desc>
        <defs><marker id="method-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#087f8c"/></marker></defs>
        <g class="method-connectors" fill="none" stroke="#087f8c" stroke-width="2.5" marker-end="url(#method-arrow)">
          <path d="M200 251 H225 V360 H255"/><path d="M200 456 H225 V360 H255"/>
          <path d="M445 360 H475 V215 H505"/><path d="M445 360 H475 V500 H505"/>
          <path d="M775 215 H800 V360 H819"/><path d="M775 500 H800 V360 H819"/>
          <path d="M1001 360 H1025 V235 H1060"/><path d="M910 451 V550 H1060"/>
          <path d="M1330 235 H1360 V752 H1330"/><path d="M1195 630 V695"/>
        </g>
        <g class="method-input">
          <rect x="25" y="190" width="175" height="122" rx="15"/>
          <text x="44" y="226" class="method-heading">Project text</text><text x="44" y="257">Objective / PDO</text><text x="44" y="284">Project description</text>
          <rect x="25" y="380" width="175" height="152" rx="15"/>
          <text x="44" y="417" class="method-heading">CPF outcome</text><text x="44" y="449">Name + description</text><text x="44" y="476">Theory of Change</text><text x="44" y="503">Indicators</text>
        </g>
        <g class="method-evidence">
          <rect x="255" y="270" width="190" height="180" rx="15"/>
          <text x="275" y="307" class="method-heading">Organize evidence</text><text x="275" y="342">Activities + results</text><text x="275" y="371">Beneficiaries + links</text><text x="275" y="400">Keep original sources</text><text x="275" y="427">and quotation IDs</text>
        </g>
        <g class="method-assessor">
          <rect x="505" y="105" width="270" height="220" rx="15"/>
          <text x="526" y="144" class="method-heading">Model A</text><text x="526" y="177">Independent assessment</text><text x="526" y="209" class="method-emphasis">Relevant or irrelevant?</text><text x="526" y="240">Irrelevant → no grade</text><text x="526" y="269">Relevant → strength 0–5</text><text x="526" y="302">Reason + source quotations</text>
          <rect x="505" y="390" width="270" height="220" rx="15"/>
          <text x="526" y="429" class="method-heading">Model B</text><text x="526" y="462">Independent assessment</text><text x="526" y="494" class="method-emphasis">Relevant or irrelevant?</text><text x="526" y="525">Irrelevant → no grade</text><text x="526" y="554">Relevant → strength 0–5</text><text x="526" y="587">Reason + source quotations</text>
        </g>
        <g class="method-gate"><path d="M910 269 L1001 360 L910 451 L819 360 Z"/><text x="910" y="350" text-anchor="middle" class="method-heading">Review</text><text x="910" y="380" text-anchor="middle" class="method-heading">needed?</text></g>
        <text x="1032" y="214" class="method-branch">NO</text><text x="941" y="538" class="method-branch">YES</text>
        <g class="method-retain">
          <rect x="1060" y="155" width="270" height="160" rx="15"/><text x="1080" y="192" class="method-heading">Retain agreement</text><text x="1080" y="227">Same relevance and score</text><text x="1080" y="256">Preserve both explanations</text><text x="1080" y="285">Keep both citation sets</text>
        </g>
        <g class="method-reviewer">
          <rect x="1060" y="430" width="270" height="200" rx="15"/><text x="1080" y="470" class="method-heading">Model C · final reviewer</text><text x="1080" y="505">Sources + anonymous A/B</text><text x="1080" y="536">Check claims and quotations</text><text x="1080" y="567">Resolve the grade boundary</text><text x="1080" y="599">Explain the final decision</text>
        </g>
        <g class="method-final"><rect x="830" y="695" width="500" height="120" rx="15"/><text x="854" y="734" class="method-heading">Save the supported final result</text><text x="854" y="768">Relevance · grade if Relevant · justification</text><text x="854" y="797">Exact project and CPF quotations · source references</text></g>
        <text x="505" y="67" class="method-caption">Same texts and assessment criteria · neither sees the other's answer</text>
      </svg>
    </div>
    <figcaption>Each arrow represents the movement of source material or a saved assessment. The program applies the review rules; Model C resolves the selected cases. Quotations remain linked to the project or CPF text.</figcaption>
  </figure>
</article>
${configuration()}${judgePilotMethod()}${workflowExamples(['agreement','weak_boundary'],'The method in practice')}<div class="method-rules">
  <article class="panel"><div class="eyebrow">RELEVANCE</div><h2>Is a specific contribution documented?</h2><p>A Relevant label needs at least one documented activity or financed feature with a specific, plausible connection to any stated pathway in this outcome. Weak or incidental contributions remain Relevant; strength is assessed separately. Shared sector vocabulary alone is insufficient.</p><p>Irrelevant means no specific contribution is supported by otherwise sufficient design information. It receives no strength grade.</p></article>
  <article class="panel"><div class="eyebrow">STRENGTH</div><h2>How strong is the contribution?</h2><p>Only Relevant cases are scored, from <strong>0 · Minimal</strong> to <strong>5 · Exceptional</strong>. The grade reflects centrality, directness and supported design commitments.</p><p><strong>Relevant/0 is distinct from Irrelevant.</strong> It represents an identifiable but incidental contribution.</p></article>
  <article class="panel"><div class="eyebrow">REVIEW</div><h2>When is Model C called?</h2><ul><li>The relevance labels differ.</li><li>Relevant grades differ by at least one point.</li><li>Either assessor reports insufficient evidence or requests review with a specific source-supported reason.</li><li>Structured answers conflict: project activity versus background, direct versus no contribution, or core versus peripheral.</li></ul></article>
</div>
<article class="panel comparison-method"><h2>How the model comparison was assembled</h2><p>The evaluation contains <strong>105 project–outcome pairs from 24 projects in 10 countries</strong>. Each pair links one project description to one outcome from its country’s selected latest CPF, including the outcome description and theory-of-change pathways.</p><p>The original A/B workflow used independent assessments and selective adjudication. Amazon Ergo and Claude Haiku were evaluated separately on the same frozen source bundle and binary relevance definitions, followed by conditional 0–5 scoring. Microsoft Decision-1.1 used the same binary definitions and source bundle, returning labels and probabilities. These later comparisons were not sent through the original A/B judge.</p><p>The Gemini 2.5 Flash pipeline has saved results for 101 matched pairs. Its score 0 is mapped to Irrelevant for comparison; it is distinct from a Relevant/0 grade in the later methodology. Output requirements and scoring procedures differ between the original pipeline, the two-assessor workflow, and the standalone comparisons.</p><p>Charts use the current filters. Binary agreement excludes missing or undecided answers pair by pair. “Common Relevant only” restricts the strength chart to pairs graded by every selected scoring model.</p></article><div class="two-col method-details">
  <article class="panel"><h2>Roles stay consistent across models</h2><p><strong>Model A and Model B:</strong> development economists and project-evaluation specialists. Assess independently, distinguish documented design from inference, and justify the relevance label and conditional grade with source quotations.</p><p><strong>Model C:</strong> an independent evaluation adjudicator. Read the original sources and anonymous competing assessments, accept or reject supported claims, and explain the final decision. Do not average the grades.</p></article>
  <article class="panel"><h2>Evidence and result handling</h2><p>Project and country identifiers; the CPF outcome name and description; organized evidence; each assessor's label, grade, justification and quotations; and the final result with its basis.</p><p>When agreement is retained, both assessments are preserved. Source quotations are checked against the original text. Each assessment and final result retains project, country and CPF identifiers, with separate relevance and strength fields.</p></article>
</div>`;}

function render(){
 const rows=cases(),isMethod=S.page==='methodology'||S.page==='cost';
 $('#overview-intro').hidden=S.page!=='overview';if(S.page==='overview')$('#overview-intro').innerHTML=openingExample();
 const [title,subtitle]=titles[S.page];$('#page-title').textContent=title;$('#page-subtitle').textContent=subtitle;
 $('.page.active')?.classList.remove('active');$('#'+S.page).classList.add('active');
 $$('[data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===S.page);if(b.dataset.page===S.page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 $('.filters').hidden=isMethod;$('.model-strip').hidden=isMethod;$('#active-summary').hidden=isMethod;$('#export-csv').hidden=isMethod;
 $('#active-summary').textContent=rows.length+' project-outcome pairs | '+new Set(rows.map(c=>c.project_ref)).size+' projects | '+new Set(rows.map(c=>c.iso3)).size+' countries';
 $('#'+S.page).innerHTML=S.page==='overview'?overview(rows):S.page==='cases'?caseTable(rows):S.page==='examples'?examples(rows):S.page==='methodology'?methodologyPage():costPage();
 $('#timestamp').textContent='Data snapshot: '+new Date(D.generated_at).toLocaleString();bindPage();
}
function bindPage(){
 bindSankey();
 $$('[data-expand]').forEach(b=>b.onclick=()=>{const row=$('#row-'+b.dataset.expand);row.hidden=!row.hidden;b.setAttribute('aria-expanded',String(!row.hidden));b.textContent=row.hidden?'Compare explanations':'Close comparison';});
 $$('[data-open]').forEach(b=>b.onclick=()=>{if(b.dataset.open)openCase(b.dataset.open,b.closest('#sankey-detail')?S.sankeyModels:[]);});$$('[data-go]').forEach(b=>b.onclick=()=>{S.page=b.dataset.go;render();});$$('[data-table-page]').forEach(b=>b.onclick=()=>{S.tablePage+=Number(b.dataset.tablePage);render();});$('#common-toggle')?.addEventListener('change',e=>{S.common=e.target.checked;render();});$('#example-model')?.addEventListener('change',e=>{S.exampleModel=e.target.value;render();});$('#download-all')?.addEventListener('click',()=>download('REAL_alignment_dashboard_data.json',JSON.stringify(D,null,2),'application/json'));}
function sourceHTML(c,kind){const p=kind==='project'?D.projects[c.project_ref]:D.outcomes[c.cpf_ref];return `<details class="source-card" id="source-${kind}" ${kind==='cpf'?'open':''}><summary>${kind==='project'?'Project description':'CPF outcome & description'}</summary><div class="source-meta">${esc(p.source_filename)}<br>Input SHA-256: ${esc(p.text_sha256)}<br>Fields: ${esc(Array.isArray(p.source_fields)?p.source_fields.join(', '):Object.keys(p.source_fields||{}).join(', '))}</div><div class="source-text" id="source-text-${kind}">${esc(p.source_text)}</div><details><summary>Structured source JSON</summary><pre class="raw-json">${esc(JSON.stringify(kind==='cpf'?p.outcome:{project_id:p.project_id,project_name:p.project_name,project_description:p.source_text,source_reference:p.source_reference},null,2))}</pre></details><details><summary>Organized evidence packet</summary><pre class="evidence-text">${esc(JSON.stringify(p.evidence,null,2))}</pre></details></details>`;}
function modelCard(c,m,a,suffix=''){if(!a)return `<article class="model-card" style="--color:${m.color}"><h3>${esc(m.name)}</h3><p class="muted">No saved result for this case.</p></article>`;const qs=(a.citations||[]).map((q,i)=>`<div class="quotation"><blockquote>${esc(q.quote)}</blockquote><div class="quote-meta"><span>${esc(q.id||q.quote_id||'')} · ${esc(q.source_type||'source')} · ${q.source_match==='exact'?'Exact source match':q.source_match==='whitespace_normalized'?'Matches after whitespace normalization':q.source_match==='not_found'?'Not located in supplied extract':'Source not identified'}</span><button class="text-button" data-quote-model="${m.key}" data-quote-index="${i}">Show in source</button></div>${q.supports?`<p class="small muted">Supports: ${esc(q.supports)}</p>`:''}</div>`).join('');return `<article class="model-card" style="--color:${m.color}"><div class="model-card-header"><h3>${esc(m.name)}${suffix?' · '+esc(suffix):''}</h3><div>${badge(a)}</div></div>${a.original_score!==undefined?`<p class="small muted">Gemini 2.5 Flash grade: ${a.original_score}. A grade of 0 means Irrelevant in that pipeline.</p>`:''}${a.basis?`<p class="small muted">Final basis: ${esc(a.basis.replaceAll('_',' '))}</p>`:''}${a.triggers?.length?`<div class="clear-note">Review triggers: ${esc(a.triggers.join(', ').replaceAll('_',' '))}</div>`:''}${a.relevance_justification?`<div class="label">Relevance justification</div><p>${esc(a.relevance_justification)}</p>`:''}${a.score_justification?`<div class="label">Score justification${numeric(a)?' · '+a.score+' / 5':''}</div><p>${esc(a.score_justification)}</p>`:''}${a.adjudication_summary?`<div class="label">Adjudication explanation</div><p>${esc(a.adjudication_summary)}</p>`:''}${a.order_check?`<details><summary>Assessment-order check: ${a.order_check.stable===true?'same decision':a.order_check.stable===false?'changed decision':'unresolved'}</summary><p>Reversed order: ${esc(a.order_check.reversed_relevance||'No decision')} ${a.order_check.reversed_score!==null?' / '+a.order_check.reversed_score:''}</p><p>${esc(a.order_check.reversed_explanation)}</p></details>`:''}${a.main_gap?`<div class="label">Main gap</div><p>${esc(a.main_gap)}</p>`:''}${a.boundary_explanation?`<details><summary>Nearest-score boundary</summary><p>${esc(a.boundary_explanation)}</p></details>`:''}${a.explanation_availability?`<p class="notes">${esc(a.explanation_availability)}</p>`:''}${typeof a.probability_relevant==='number'?`<div class="probability-row"><span>Relevant probability: ${(100*a.probability_relevant).toFixed(2)}%</span><span>Sufficiency: ${typeof a.probability_sufficient==='number'?(100*a.probability_sufficient).toFixed(2)+'%':'—'}</span></div>`:''}${a.missing_information?.length?`<div class="clear-note">Missing: ${esc(a.missing_information.join(' '))}</div>`:''}${qs?`<div class="label">Supporting quotations</div>${qs}`:a.explanation_availability?'':'<p class="notes">No separate quotation field is stored for this result. Any quotations inside the original justification remain above.</p>'}<details><summary>Raw result JSON</summary><pre class="raw-json">${esc(JSON.stringify(a.raw,null,2))}</pre></details></article>`;}
function openCase(id,extraModels=[]){const c=D.cases.find(x=>x.case_id===id);if(!c)return;S.caseId=id;$('#case-eyebrow').textContent=c.country+' | '+c.project_id;$('#case-title').textContent=c.project_name;const projectCases=D.cases.filter(x=>x.project_ref===c.project_ref);$('#case-controls').innerHTML=`<label for="case-outcome" class="small">CPF outcome</label><select id="case-outcome">${projectCases.map(x=>`<option value="${x.case_id}" ${x.case_id===id?'selected':''}>${esc(x.outcome_name)}</option>`).join('')}</select><button class="button" id="download-case">Download case JSON</button>`;const show=D.models.filter(m=>S.models.has(m.key)||extraModels.includes(m.key)||m.key==='final'||m.kind==='judge'&&ans(c,m.key));$('#case-content').innerHTML=`<div class="case-layout"><aside class="source-column">${sourceHTML(c,'project')}${sourceHTML(c,'cpf')}<details class="source-card"><summary>Case & source links</summary><pre class="raw-json">${esc(JSON.stringify({...Object.fromEntries(Object.entries(c).filter(([k])=>!['runs','legacy','decision_with_examples'].includes(k)))},null,2))}</pre></details></aside><div>${show.map(m=>modelCard(c,m,ans(c,m.key))).join('')}${c.decision_with_examples?.['1']?`<details class="source-card"><summary>Decision-1.1 with labelled examples · separate prompt condition</summary>${modelCard(c,model('decision'),c.decision_with_examples['1'],'with examples')}</details>`:''}</div></div>`;$('#case-outcome').onchange=e=>openCase(e.target.value,extraModels);$('#download-case').onclick=()=>download(`${c.project_id}_${c.outcome_key}.json`,JSON.stringify({case:Object.fromEntries(Object.entries(c).filter(([k])=>!['runs','legacy','decision_with_examples'].includes(k))),project:D.projects[c.project_ref],cpf:D.outcomes[c.cpf_ref],results:{...(c.legacy?{legacy:c.legacy}:{}),...c.runs['1']}},null,2),'application/json');$$('[data-quote-model]').forEach(b=>b.onclick=()=>{const a=ans(c,b.dataset.quoteModel);const q=a?.citations[+b.dataset.quoteIndex];if(q)revealQuote(c,q);});const dialog=$('#case-dialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
function revealQuote(c,q){const kind=q.source_type;if(!['project','cpf'].includes(kind))return;const p=kind==='project'?D.projects[c.project_ref]:D.outcomes[c.cpf_ref];const text=p.source_text,idx=text.indexOf(q.quote),holder=$('#source-text-'+kind);holder.innerHTML=idx>=0?esc(text.slice(0,idx))+`<mark id="active-quote">${esc(q.quote)}</mark>`+esc(text.slice(idx+q.quote.length)):esc(text);$('#source-'+kind).open=true;(idx>=0?$('#active-quote'):holder).scrollIntoView({behavior:'smooth',block:'center'});if(idx<0)notice('This quotation matches only after normalization, or is not an exact substring. The original source text is displayed unchanged.');}
function download(name,value,type){const url=URL.createObjectURL(new Blob([value],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function csv(){const ms=selected(),head=['Project ID','Project name','Country','CPF outcome','Outcome key',...ms.flatMap(m=>[m.name+' relevance',m.name+' score',m.name+' justification',m.name+' supporting quotations'])],lines=[head];for(const c of cases())lines.push([c.project_id,c.project_name,c.country,c.outcome_name,c.outcome_key,...ms.flatMap(m=>{const a=ans(c,m.key);return [a?.relevance??'',a?.score??'',a?.score_justification||a?.relevance_justification||a?.explanation_availability||'',(a?.citations||[]).map(q=>q.quote).join('\n\n')];})]);const quote=v=>{let s=String(v??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};download('REAL_alignment_filtered_comparison.csv','\ufeff'+lines.map(row=>row.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8');}
function validate(data){if(data?.schema!=='real-alignment-dashboard-v1'||!Array.isArray(data.cases)||!Array.isArray(data.models)||!data.projects||!data.outcomes)throw new Error('Choose a dashboard data.json export, not an individual result.');if(new Set(data.cases.map(c=>c.case_id)).size!==data.cases.length)throw new Error('Duplicate case IDs.');for(const m of data.models)if(!/^[a-z][a-z0-9_]*$/.test(m.key)||!/^#[a-f0-9]{6}$/i.test(m.color))throw new Error('Invalid model metadata.');for(const c of data.cases){if(!/^[a-f0-9]{64}$/i.test(c.case_id)||!data.projects[c.project_ref]||!data.outcomes[c.cpf_ref])throw new Error('Invalid case/source reference.');for(const r of Object.values(c.runs))for(const a of Object.values(r))if(a.score!==null&&a.score!==undefined&&(!Number.isInteger(a.score)||a.score<0||a.score>5))throw new Error('Invalid numeric grade.');}return data;}
function populate(){const countries=Array.from(new Map(D.cases.map(c=>[c.iso3,c.country])).entries()).sort((a,b)=>a[1].localeCompare(b[1]));$('#country').innerHTML='<option value="">All countries</option>'+countries.map(([iso,name])=>`<option value="${esc(iso)}">${esc(name)}</option>`).join('');$('#country').value=S.country;$('#model-toggles').innerHTML=D.models.map(m=>`<button class="model-chip" style="--color:${m.color}" aria-pressed="${S.models.has(m.key)}" data-model="${m.key}"><i class="swatch"></i>${esc(m.name)}</button>`).join('');$$('[data-model]').forEach(b=>b.onclick=()=>{if(S.models.has(b.dataset.model)){if(S.models.size===1)return;S.models.delete(b.dataset.model);}else S.models.add(b.dataset.model);b.setAttribute('aria-pressed',String(S.models.has(b.dataset.model)));S.tablePage=0;render();});}
$$('[data-page]').forEach(b=>b.onclick=()=>{S.page=b.dataset.page;render();});let searchTimer;$('#search').oninput=e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{S.query=e.target.value.trim();S.tablePage=0;render();},130);};for(const [id,key]of [['country','country'],['scope','scope'],['case-filter','filter']])$('#'+id).onchange=e=>{S[key]=e.target.value;S.tablePage=0;render();};$('#reset').onclick=()=>{Object.assign(S,{query:'',country:'',scope:'all',filter:'all',tablePage:0});$('#search').value='';$('#country').value='';$('#scope').value='all';$('#case-filter').value='all';notice('');render();};$('#close-case').onclick=()=>$('#case-dialog').close();$('#case-dialog').onclick=e=>{if(e.target===$('#case-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}};$('#export-csv').onclick=csv;$('#import').onclick=()=>$('#import-file').click();$('#import-file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;D=validate(JSON.parse(await file.text()));populate();render();notice('Imported '+file.name+'. All comparisons now use this dataset.');}catch(error){notice('Import failed: '+error.message);}finally{e.target.value='';}};$('#refresh').onclick=async()=>{if(location.protocol==='file:'){notice('Offline snapshot: use Import JSON to load a newer data.json, or launch the local Python server for refresh.');return;}const button=$('#refresh');button.disabled=true;button.textContent='Reading saved files…';try{const res=await fetch('./data.json?v='+Date.now(),{cache:'no-store'});if(!res.ok)throw new Error('The local data reader returned HTTP '+res.status);D=validate(await res.json());populate();render();notice('Deployed snapshot reloaded. No model calls were made.');}catch(error){notice('Refresh failed: '+error.message+'. The current snapshot remains available.');}finally{button.disabled=false;button.textContent='Reload snapshot';}};
validate(D);populate();render();
window.REALDashboard={state:S,getData:()=>D,getFilteredCases:cases,openCase,render,validate};
})();
