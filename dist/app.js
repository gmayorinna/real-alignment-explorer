(() => {
  'use strict';
  let D = JSON.parse(document.getElementById('embedded-data').textContent);
  const $ = s => document.querySelector(s),
    $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  } [c]));
  const labels = ['', 'Negligible', 'Modest', 'Substantial', 'High'];
  const criteria = {
    strategy_alignment: 'Alignment with strategy',
    context_ambition: 'Country context and ambition',
    responsiveness: 'Responsiveness',
    objective_clarity: 'Objective clarity and monitorability'
  };
  const S = {
    page: 'overview',
    query: '',
    country: '',
    scope: 'all',
    classFilter: '',
    filter: 'all',
    tablePage: 0,
    models: new Set(['a', 'b', 'final']),
    criterion: 'strategy_alignment',
    caseId: null,
    sankeyModels: ['a', 'b', 'final']
  };
  const answer = (c, k) => c.results[k],
    result = (c, k) => answer(c, k)?.result,
    model = k => D.models.find(m => m.key === k),
    selected = () => D.models.filter(m => S.models.has(m.key));
  const pct = (n, d) => d ? (100 * n / d).toFixed(1) + '%' : '—';
  const relevant = a => a?.result.relevance || 'Unassessable';
  const criterion = (a, key = S.criterion) => a?.result.criteria.find(c => c.criterion === key);
  const short = (v, n = 350) => String(v || '').length > n ? String(v).slice(0, n) + '…' : String(v || '');
  const status = a => !a ? 'Not called' : a.aggregate.status === 'irrelevant' ? 'Irrelevant' : a.aggregate.status === 'pending_evidence' ? 'Overall class pending' : a.aggregate.status === 'pending_relevance' ? 'Relevance pending' : `${a.aggregate.class_label} (${a.aggregate.class_code})`;
  const badge = a => !a ? '<span class="muted">Not called</span>' : `<span class="badge ${relevant(a)==='Relevant'?'rel-yes':'rel-no'}">${esc(relevant(a))}</span><div class="status-note">${esc(status(a))}</div>`;
  const same = (c) => result(c, 'a').relevance === result(c, 'b').relevance;

  function filtered() {
    return D.cases.filter(c => (!S.query || [c.project_id, c.project_name, c.country, c.outcome_name].join(' ').toLowerCase().includes(S.query.toLowerCase())) && (!S.country || c.iso3 === S.country) && (S.scope !== 'reviewed' || answer(c, 'judge')) && (!S.classFilter || answer(c, 'final').aggregate.status === S.classFilter) && (S.filter === 'all' || S.filter === 'different' && !same(c) || S.filter === 'agree' && same(c) || S.filter === 'judge' && answer(c, 'judge') || S.filter === 'retained' && !answer(c, 'judge')));
  }
  const metric = (label, value, note) => `<div class="metric"><div class="metric-label">${esc(label)}</div><div class="metric-value">${value}</div><p class="notes">${esc(note)}</p></div>`;
  const link = (c, text = 'Explore this case') => `<button class="text-button" data-open="${c.case_id}">${esc(text)}</button>`;

  function quote(q) {
    const s = D.sources[q.document_id];
    return `<blockquote>${esc(q.quote)}</blockquote><p class="notes">${esc(s?.kind==='project'?'Project source':'CPF source')} · ${esc(s?.source_filename)}${q.page?' · page '+esc(q.page):''}<br>${esc(q.supports)}</p>`;
  }

  function assessment(c, k) {
    const a = answer(c, k),
      m = model(k);
    if (!a) return `<article class="model-card" style="--color:${m.color}"><h3>${esc(m.name)}</h3><p>Not called. The program retained agreement and both assessors’ explanations and citations.</p></article>`;
    const r = a.result;
    return `<article class="model-card" style="--color:${m.color}"><header><div class="eyebrow">${esc(m.role)}</div><h3>${esc(m.name)}</h3>${badge(a)}</header><h4>Relevance decision</h4><p>${esc(r.relevance_justification)}</p><details><summary>Supporting relevance quotations (${r.relevance_citations.length})</summary>${r.relevance_citations.map(quote).join('')}</details>${r.criteria.map(x=>`<section class="criterion-detail"><h4>${esc(criteria[x.criterion])} <span class="badge class-${x.score||0}">${x.score?esc(labels[x.score])+' ('+x.score+')':'Unassessable'}</span></h4><p>${esc(x.explanation)}</p>${x.missing_evidence.length?`<p class="missing">Missing evidence: ${esc(x.missing_evidence.join(' '))}</p>`:''}<details><summary>Nearest alternative and quotations (${x.citations.length})</summary><p>${esc(x.nearest_alternative)}</p>${x.citations.map(quote).join('')}</details></section>`).join('')}${r.criteria.length?`<h4>Overall explanation</h4><p>${esc(r.overall_explanation)}</p>`:'<p class="notes">The rubric was not called after this relevance decision.</p>'}${r.resolution?`<details><summary>Adjudicator: accepted and rejected claims</summary>${r.resolution.map(x=>`<p><strong>Assessment ${esc(x.assessment_label)}</strong></p><p>${esc(x.explanation)}</p><p>Accepted: ${esc(x.accepted_claims.join('; '))}</p><p>Rejected: ${esc(x.rejected_claims.join('; '))}</p>${(x.citations||[]).map(quote).join('')}`).join('')}</details>`:''}</article>`;
  }

  function distribution(rows, ms, categories, value, title) {
    const counts = ms.map(m => categories.map(cat => rows.filter(c => value(answer(c, m.key)) === cat.key).length)),
      max = Math.max(1, ...counts.flat()),
      W = 1000,
      H = 320,
      L = 35,
      T = 25,
      ph = 240,
      group = 940 / categories.length,
      bw = Math.min(50, group * .8 / ms.length);
    let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">`;
    for (let i = 0; i <= 4; i++) {
      const n = Math.ceil(max * i / 4);
      svg += `<text x="25" y="${T+ph-n/max*ph+4}" text-anchor="end">${n}</text>`;
    }
    categories.forEach((cat, i) => {
      let x = L + group * (i + .5);
      svg += `<text x="${x}" y="${H-25}" text-anchor="middle">${esc(cat.label)}</text>`;
      ms.forEach((m, j) => {
        const n = counts[j][i],
          h = n / max * ph;
        svg += `<rect x="${x-ms.length*bw/2+j*bw}" y="${T+ph-h}" width="${bw-3}" height="${h}" fill="${m.color}"><title>${esc(m.name)}: ${esc(cat.label)} — ${n}</title></rect>`;
      });
    });
    return svg + '</svg><div class="chart-legend">' + ms.map(m => `<span style="--color:${m.color}"><i class="swatch"></i>${esc(m.name)}</span>`).join('') + '</div>' + `<details><summary>Exact counts</summary><div class="table-scroll"><table class="small-table"><thead><tr><th>Assessment</th>${categories.map(c=>`<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${ms.map((m,i)=>`<tr><td>${esc(m.name)}</td>${counts[i].map(n=>`<td>${n}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }

  function sankey(rows) {
    const keys = S.sankeyModels,
      included = rows.filter(c => keys.every(k => answer(c, k))),
      cats = ['Relevant', 'Irrelevant', 'Unassessable'];
    if (!included.length) return '<article class="panel"><h2>Assessment paths</h2><p>No matched cases for these models.</p></article>';
    const groups = new Map();
    for (const c of included) {
      const states = keys.map(k => relevant(answer(c, k))),
        key = states.join('|');
      if (!groups.has(key)) groups.set(key, {
        states,
        count: 0,
        ids: []
      });
      groups.get(key).count++;
      groups.get(key).ids.push(c.case_id);
    }
    const W = 1100,
      H = 400,
      xs = [160, 520, 880],
      top = 75,
      scale = 260 / included.length,
      nodes = keys.map(k => {
        let y = top;
        const map = new Map();
        for (const state of cats) {
          const n = included.filter(c => relevant(answer(c, k)) === state).length;
          if (n) {
            map.set(state, {
              y,
              h: n * scale,
              offset: 0,
              n
            });
            y += n * scale + 24;
          }
        }
        return map;
      });
    let svg = `<svg class="sankey-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Relevance decisions across three selected assessments">`;
    keys.forEach((k, i) => {
      svg += `<text x="${xs[i]}" y="28" text-anchor="middle">${esc(model(k).name)}</text>`;
    });
    [...groups.values()].forEach((g, index) => {
      const ys = g.states.map((s, i) => {
        const n = nodes[i].get(s),
          y = n.y + n.offset;
        n.offset += g.count * scale;
        return y;
      });
      for (let i = 0; i < 2; i++) {
        const a = xs[i] + 16,
          b = xs[i + 1],
          mid = (a + b) / 2,
          h = g.count * scale;
        svg += `<path class="flow-band" data-route="${index}" tabindex="0" role="button" aria-label="${esc(g.states.join(' to '))}: ${g.count} pairs" d="M ${a} ${ys[i]} C ${mid} ${ys[i]},${mid} ${ys[i+1]},${b} ${ys[i+1]} L ${b} ${ys[i+1]+h} C ${mid} ${ys[i+1]+h},${mid} ${ys[i]+h},${a} ${ys[i]+h} Z" fill="${model(keys[i]).color}" opacity=".25"><title>${esc(g.states.join(' → '))}: ${g.count} pairs</title></path>`;
      }
    });
    nodes.forEach((map, i) => map.forEach((n, state) => {
      svg += `<rect x="${xs[i]}" y="${n.y}" width="16" height="${n.h}" fill="${model(keys[i]).color}"/><text x="${i===0?xs[i]-10:xs[i]+25}" y="${n.y+n.h/2+5}" text-anchor="${i===0?'end':'start'}">${esc(state)} · ${n.n}</text>`;
    }));
    svg += '</svg>';
    window.currentRoutes = [...groups.values()];
    return `<article class="panel"><h2>How the same cases move between assessments</h2><p class="notes">${included.length} matched pairs. Select a band to see its projects and outcomes. Judge C appears only where called.</p><div class="sankey-controls">${keys.map((k,i)=>`<select aria-label="Sankey assessment ${i+1}" data-sankey="${i}">${D.models.map(m=>`<option value="${m.key}" ${m.key===k?'selected':''}>${esc(m.name)}</option>`).join('')}</select>`).join('')}</div><div class="sankey-scroll">${svg}</div><details><summary>Choose an assessment path</summary><div class="route-choices">${[...groups.values()].map((g,i)=>`<button class="button" data-route="${i}">${esc(g.states.join(" ? "))} ? ${g.count}</button>`).join(" ")}</div></details><div id="route-detail"></div></article>`;
  }

  function example(c, category) {
    return `<details class="worked-case"><summary><strong>${esc(category)} · ${esc(c.country)} · ${esc(c.project_id)}</strong><span>${esc(c.outcome_name)}</span></summary><div class="worked-body"><h3>${esc(c.project_name)}</h3><div class="mini-flow"><span>Project + CPF</span> → <span>Source evidence</span> → <span>A + B relevance</span> → <span>Relevant: four criteria</span> → <span>${answer(c,'judge')?'C adjudicates':'Retain agreement'}</span></div><p>${esc(c.outcome_description)}</p><div class="compare-cards">${['a','b',...(answer(c,'judge')?['judge']:[]),'final'].map(k=>assessment(c,k)).join('')}</div>${link(c,'Read original source text and extracted evidence')}</div></details>`;
  }

  function overview(rows) {
    const fin = rows.map(c => answer(c, 'final')),
      r = fin.filter(a => relevant(a) === 'Relevant').length,
      irr = fin.filter(a => relevant(a) === 'Irrelevant').length,
      pending = fin.filter(a => a.aggregate.status === 'pending_evidence').length,
      reviewed = rows.filter(c => answer(c, 'judge')).length,
      agree = rows.filter(same).length;
    const chosen = rows.find(c => c.project_id === 'P510448') || rows[0];
    $('#overview-intro').innerHTML = chosen ? `<article class="panel opening-example"><div class="eyebrow">ONE PROJECT · ONE CPF OUTCOME</div><h2>${esc(chosen.project_name)}</h2><p>${esc(chosen.country)} · ${esc(chosen.project_id)}</p><h3>${esc(chosen.outcome_name)}</h3><p>${esc(short(chosen.outcome_description,450))}</p>${badge(answer(chosen,'final'))}<p>${esc(short(result(chosen,'final').relevance_justification,650))}</p>${link(chosen,'Compare decisions and supporting text')}</article>` : '';
    const chartCats = [{
      key: 'Relevant',
      label: 'Relevant'
    }, {
      key: 'Irrelevant',
      label: 'Irrelevant'
    }, {
      key: 'Unassessable',
      label: 'Unassessable'
    }];
    const critCats = [1, 2, 3, 4].map(n => ({
      key: n,
      label: n + ' · ' + labels[n]
    })).concat([{
      key: 'missing',
      label: 'Unassessable'
    }, {
      key: 'gated',
      label: 'Not scored: gate'
    }]);
    return `<div class="metrics">${metric('Project–outcome pairs',rows.length,'One project assessed separately against each CPF outcome')}${metric('Relevant / Irrelevant',r+' / '+irr,'Final binary relevance decisions')}${metric('Conditional reviews',reviewed,pct(reviewed,rows.length)+' of these pairs')}${metric('Overall classes pending',pending,'A required criterion lacks evidence')}</div><article class="panel"><h2>Relevance decisions by assessment</h2><p class="notes">A and B assessed every pair. C assessed only triggered cases; its denominator is ${reviewed}. The workflow result retains agreement or follows adjudication.</p>${distribution(rows,selected(),chartCats,a=>a?relevant(a):null,'Binary relevance distribution')}</article><article class="panel"><h2>Scores within Relevant pairs</h2><label>Criterion <select id="criterion">${Object.entries(criteria).map(([k,n])=>`<option value="${k}" ${k===S.criterion?'selected':''}>${n}</option>`).join('')}</select></label><p class="notes">These are individual criterion scores, not overall alignment classes. Unassessable means required evidence is missing. Not scored: gate means the model did not select Relevant.</p>${distribution(rows,selected(),critCats,a=>!a?null:relevant(a)!=='Relevant'?'gated':criterion(a)?.score??'missing','Criterion score distribution')}</article><article class="panel"><h2>Three findings</h2><div class="findings-grid"><section><h3>${rows.length-agree} relevance disagreements</h3><p>A and B agree on relevance for ${agree}/${rows.length} pairs (${pct(agree,rows.length)}). Compare their cited operative activities to inspect the relevance boundary.</p></section><section><h3>${reviewed} cases reviewed</h3><p>The judge is called for a relevance difference, any criterion score difference, evidence sufficiency differences, or a source-supported review request. ${rows.length-reviewed} retain agreement.</p></section><section><h3>${pending} overall classes pending</h3><p>Responsiveness needs a reference period and dated evidence of changes or stability. The current inputs do not establish that criterion. Available criterion scores and relevance decisions remain visible.</p></section></div></article>${sankey(rows)}<article class="panel"><h2>A/B relevance agreement</h2><p>${agree}/${rows.length} pairs · ${pct(agree,rows.length)}</p><div class="table-scroll"><table class="small-table"><thead><tr><th>A / B</th><th>Relevant</th><th>Irrelevant</th></tr></thead><tbody>${['Relevant','Irrelevant'].map(a=>`<tr><th>${a}</th>${['Relevant','Irrelevant'].map(b=>`<td>${rows.filter(c=>result(c,'a').relevance===a&&result(c,'b').relevance===b).length}</td>`).join('')}</tr>`).join('')}</tbody></table></div></article>`;
  }

  function methodology() {
    const rub = D.protocol.rubric;
    return `<article class="panel"><h2>Relevance first, then four equally weighted criteria</h2><p>Compare the project’s operative design with one selected outcome from its country’s latest CPF. Evidence is organised once from the source text. A and B then decide independently.</p><div class="method-diagram"><div class="method-input">Project description + selected latest CPF outcome, description and ToC</div><div class="arrow">↓</div><div class="method-input">Extract source-linked development problem, operative activities, outcomes and indicators</div><div class="arrow">↓</div><div class="review-lanes">${['A','B'].map(x=>`<section><strong>Independent model ${x}</strong><p>1. Relevance screen</p><div class="branches"><div><b>Irrelevant</b><p>Save reason + quotations. No rubric call.</p></div><div><b>Relevant</b><p>Separate rubric call: score four criteria, 1–4 each.</p></div><div><b>Insufficient evidence</b><p>Relevance stays pending. No rubric call.</p></div></div></section>`).join('')}</div><div class="arrow">↓</div><div class="method-input">Program compares relevance, criterion scores, evidence sufficiency and source-supported review requests</div><div class="branches"><section><strong>Review needed → Model C</strong><p>Read original sources and anonymised A/B assessments; check claims and citations; resolve each issue. C also screens relevance before scoring.</p></section><section><strong>No review → retain agreement</strong><p>Preserve both explanations and both quotation sets. No extra consolidator call.</p></section></div><div class="arrow">↓</div><div class="method-input">Save relevance, each criterion, explanations, exact quotations and overall status. Compute the equal-weight mean only when all four criteria are assessable.</div></div></article><article class="panel"><h2>What triggers review?</h2><ul><li>A and B disagree on Relevant versus Irrelevant, or on relevance evidence sufficiency.</li><li>Both select Relevant, but any criterion score differs by at least one point.</li><li>One marks a criterion assessable and the other marks it unassessable.</li><li>Either model requests review of a specific issue with source references.</li></ul><p>No random audit is used. Matching wording or identical quotations are not required for agreement.</p></article><article class="panel"><h2>The four criteria · 25% each</h2><div class="scale-grid">${rub.criteria.map(x=>`<section><h3>${esc(x.name)}</h3><p>${esc(x.focus)}</p><details><summary>Score definitions 1–4</summary>${Object.entries(x.anchors).map(([n,t])=>`<p><strong>${n} · ${labels[n]}</strong><br>${esc(t)}</p>`).join('')}</details></section>`).join('')}</div><p><strong>1 Negligible · 2 Modest · 3 Substantial · 4 High</strong></p><p>All four assessable: calculate their unrounded mean. Below 1.5 = Negligible; 1.5 to below 2.5 = Modest; 2.5 to below 3.5 = Substantial; 3.5–4 = High. Exact midpoint ties go to the higher class.</p><p>If any criterion is unassessable, the mean and overall class stay empty and the status is pending evidence. Weights are never redistributed. Irrelevant receives no numerical score.</p></article><article class="panel"><h2>Roles, sources and settings</h2><p>A and B act as development economists and project-evaluation specialists. They explain the development problem, operative design and causal connection, supporting judgments with exact quotations. C acts as an independent evaluation adjudicator, checks accepted and rejected claims, and does not average model classes.</p><p>Original source text is supplied alongside extracted evidence. Outcomes and indicators are stored separately. Indicators can corroborate a measurable intended result; their absence alone does not lower a score.</p><p>A and B calls overlap with a global limit of ${D.protocol.concurrency} active model calls. A uses high reasoning effort; B uses high thinking. C uses its configured default settings. Maximum output budgets: A 16,000; B 32,768; C 32,768 tokens. Incomplete outputs can use a larger recorded budget, up to 65,536 where supported.</p><p>Every API response is checkpointed locally before validation. Exact source quotations, source identity, relevance gates and scoring rules are validated. The current delivery mode defers Databricks upload.</p><p class="notes">This is a latest-CPF design comparison with an adapted equal-weight rubric. It does not establish relevance at project closing without the necessary historical sources.</p></article>`;
  }

  function table(rows) {
    const start = S.tablePage * 15,
      list = rows.slice(start, start + 15);
    return `<article class="panel"><h2>Project–outcome comparison</h2><p>Expand a case to compare relevance, every criterion, justifications and source quotations.</p><div class="table-scroll"><table class="case-table"><thead><tr><th>Project</th><th>Country / CPF outcome</th>${D.models.map(m=>`<th>${esc(m.name)}</th>`).join('')}<th>Evidence</th></tr></thead><tbody>${list.map(c=>`<tr><td><button class="text-button" data-open="${c.case_id}">${esc(c.project_id)}</button><p>${esc(c.project_name)}</p></td><td>${esc(c.country)}<p><strong>${esc(c.outcome_name)}</strong></p></td>${D.models.map(m=>`<td>${badge(answer(c,m.key))}${answer(c,m.key)?`<div class="criterion-mini">${result(c,m.key).criteria.map(x=>`<div>${esc(criteria[x.criterion])}: <strong>${x.score||'Unassessable'}</strong></div>`).join('')}</div>`:''}</td>`).join('')}<td>${link(c,'Compare explanations')}</td></tr>`).join('')}</tbody></table></div>${!rows.length?'<p>No cases match these filters.</p>':''}<div class="pager"><span>${rows.length?start+1:0}–${Math.min(start+15,rows.length)} of ${rows.length} pairs</span><button class="button" data-page-step="-1" ${start?'':'disabled'}>Previous</button><button class="button" data-page-step="1" ${start+15<rows.length?'':'disabled'}>Next</button></div></article>`;
  }

  function cost() {
    const rows = D.costs.rows,
      total = rows.reduce((n, r) => n + r.estimated_usd, 0),
      fmt = n => '$' + n.toFixed(3);
    return `<article class="panel"><h2>Estimated average cost</h2><p>The evaluation processed ${D.summary.projects} projects and ${D.summary.pairs} project–outcome pairs. Recorded calls with usable token counts cost an estimated <strong>${fmt(total)}</strong>, averaging <strong>${fmt(total/D.summary.projects)} per project</strong>.</p><div class="table-scroll"><table class="small-table"><thead><tr><th>Role</th><th>Model</th><th>Recorded calls</th><th>Calls with usage</th><th>Estimated total</th><th>Per portfolio project</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.role.replaceAll('_',' '))}</td><td>${esc(D.models.find(m=>m.id===r.model_id)?.name||'Evidence extractor')}</td><td>${r.calls}</td><td>${r.priced_calls}</td><td>${fmt(r.estimated_usd)}</td><td>${fmt(r.estimated_usd/D.summary.projects)}</td></tr>`).join('')}</tbody></table></div><p class="notes">Estimates use the saved catalogue rates, not invoices. Includes recorded correction attempts and evidence extraction. ${D.costs.unpriced_calls} calls lack usable pricing/usage and are excluded from the estimate. Per-project figures divide by all ${D.summary.projects} portfolio projects; judge calls occur only for triggered pairs. Cached extractions reused from outside this run are not charged again in this run’s recorded-call estimate.</p></article>`;
  }

  function sourcePanel(id) {
    const s = D.sources[id],
      e = s.evidence;
    return `<details class="source-card"><summary>${esc(s.kind==='project'?'Project source':'CPF outcome source')} · ${esc(s.source_filename)}</summary><p class="notes">${esc(s.coverage)}</p><pre class="source-text">${esc(s.text)}</pre><details><summary>Organised evidence, outcomes and indicators</summary><pre class="raw-json">${esc(JSON.stringify(e,null,2))}</pre></details></details>`;
  }

  function openCase(id) {
    const c = D.cases.find(c => c.case_id === id);
    if (!c) return;
    S.caseId = id;
    $('#case-title').textContent = c.project_id + ' · ' + c.project_name;
    $('#case-eyebrow').textContent = c.country;
    const siblings = D.cases.filter(x => x.project_id === c.project_id && x.iso3 === c.iso3);
    $('#case-controls').innerHTML = `<label>CPF outcome <select id="case-outcome">${siblings.map(x=>`<option value="${x.case_id}" ${x.case_id===id?'selected':''}>${esc(x.outcome_name)}</option>`).join('')}</select></label><button class="button" id="download-case">Download case JSON</button>`;
    $('#case-content').innerHTML = `<div class="case-body"><h3>${esc(c.outcome_name)}</h3><p>${esc(c.outcome_description)}</p><details><summary>Why review was ${answer(c,'judge')?'called':'not called'}</summary><ul>${c.review_triggers.map(t=>`<li>${esc(triggerText(t))}</li>`).join('')||'<li>Agreement retained; no review trigger.</li>'}</ul></details>${sourcePanel(c.project_document_id)}${sourcePanel(c.cpf_document_id)}<div class="compare-cards">${D.models.map(m=>assessment(c,m.key)).join('')}</div></div>`;
    $('#case-outcome').onchange = e => openCase(e.target.value);
    $('#download-case').onclick = () => download(c.project_id + '_' + c.outcome_key + '.json', JSON.stringify({
      case: c,
      sources: [D.sources[c.project_document_id], D.sources[c.cpf_document_id]]
    }, null, 2), 'application/json');
    if (!$('#case-dialog').open) $('#case-dialog').showModal();
  }

  function triggerText(t) {
    const [kind, key] = t.split(':');
    return ({
      relevance_disagreement: 'Assessors disagree on relevance',
      relevance_evidence_disagreement: 'Assessors disagree on whether relevance is assessable',
      criterion_score: 'Criterion scores differ',
      evidence_sufficiency: 'Criterion evidence sufficiency differs',
      source_supported_review: 'An assessor requests a source-supported review'
    } [kind] || kind) + (key ? ' · ' + (criteria[key] || key) : '');
  }

  function download(name, value, type) {
    const url = URL.createObjectURL(new Blob([value], {
        type
      })),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csv() {
    const rows = [
      ['Country', 'Project ID', 'Project name', 'CPF outcome', ...D.models.flatMap(m => [m.name + ' relevance', m.name + ' overall status', ...Object.values(criteria).map(n => m.name + ' ' + n), m.name + ' relevance justification', m.name + ' quotations'])]
    ];
    for (const c of filtered()) rows.push([c.country, c.project_id, c.project_name, c.outcome_name, ...D.models.flatMap(m => {
      const a = answer(c, m.key);
      return [a?.result.relevance || '', a?.aggregate.status || '', ...Object.keys(criteria).map(k => criterion(a, k)?.score ?? ''), a?.result.relevance_justification || '', a?.result.relevance_citations.map(q => q.quote).join('\n\n') || ''];
    })]);
    const safe = v => {
      v = String(v ?? '');
      if (/^[=+@-]/.test(v)) v = "'" + v;
      return '"' + v.replaceAll('"', '""') + '"';
    };
    download('alignment_relevance_criteria.csv', '\ufeff' + rows.map(r => r.map(safe).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }

  function validate(d) {
    if (!Array.isArray(d.models) || d.models.map(m => m.key).sort().join(',') !== 'a,b,final,judge' || d.models.some(m => !/^#[0-9a-f]{6}$/i.test(m.color))) throw Error('Invalid assessment roles or colours.');
    if (d.schema !== 'real-alignment-relevance-criteria-v2' || !Array.isArray(d.cases) || !d.sources) throw Error('Choose a relevance-first criterion dashboard export.');
    if (new Set(d.cases.map(c => c.case_id)).size !== d.cases.length) throw Error('Duplicate cases.');
    for (const c of d.cases) {
      for (const k of ['a', 'b', 'final'])
        if (!c.results[k]) throw Error('Missing result');
      for (const a of Object.values(c.results)) {
        if (a.result.relevance !== 'Relevant' && a.result.criteria.length) throw Error('Rubric bypassed relevance gate');
        if (a.aggregate.status === 'pending_evidence' && a.aggregate.class_code !== null) throw Error('Pending class cannot have a score');
      }
    }
    return d;
  }

  function render() {
    const rows = filtered(),
      hide = ['methodology', 'cost'].includes(S.page);
    $$('.page').forEach(p => p.classList.toggle('active', p.id === S.page));
    $$('[data-page]').forEach(b => {
      b.classList.toggle('active', b.dataset.page === S.page);
      b.setAttribute('aria-current', b.dataset.page === S.page ? 'page' : 'false');
    });
    $('.filters').hidden = hide;
    $('.model-strip').hidden = hide;
    $('#active-summary').textContent = hide ? '' : `${rows.length} project–outcome pairs · ${new Set(rows.map(c=>c.project_id)).size} projects · ${new Set(rows.map(c=>c.iso3)).size} countries`;
    $('#overview-intro').innerHTML = '';
    const titles = {
      overview: ['Project–CPF alignment', 'Assess whether projects support selected country outcomes, then examine the strength of the documented contribution.'],
      methodology: ['How alignment is assessed', 'Independent relevance screens, source-linked evidence, four criteria and selective adjudication.'],
      examples: ['From evidence to decision', 'Real examples of relevance decisions and criterion classes, with each model’s explanation and quotations.'],
      cases: ['All project–outcome results', 'Search a project and compare every assessment with the source text.'],
      cost: ['Cost estimate', 'Recorded token usage for the current evaluation.']
    };
    $('#page-title').textContent = titles[S.page][0];
    $('#page-subtitle').textContent = titles[S.page][1];
    $('#' + S.page).innerHTML = S.page === 'overview' ? overview(rows) : S.page === 'methodology' ? methodology() : S.page === 'cases' ? table(rows) : S.page === 'cost' ? cost() : D.examples.filter(e => rows.some(c => c.case_id === e.case_id)).map(e => example(D.cases.find(c => c.case_id === e.case_id), e.category)).join('') || '<p>No representative cases match these filters.</p>';
    $('#timestamp').textContent = 'Results snapshot · ' + new Date(D.generated_at).toLocaleDateString();
    bind();
  }

  function populate() {
    const countries = [...new Map(D.cases.map(c => [c.iso3, c.country]))].sort((a, b) => a[1].localeCompare(b[1]));
    $('#country').innerHTML = '<option value="">All countries</option>' + countries.map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('');
    $('#model-toggles').innerHTML = D.models.map(m => `<button class="model-chip" style="--color:${m.color}" data-model="${m.key}" aria-pressed="${S.models.has(m.key)}"><i class="swatch"></i>${esc(m.name)}</button>`).join('');
    $$('[data-model]').forEach(b => b.onclick = () => {
      if (S.models.has(b.dataset.model)) {
        if (S.models.size === 1) return;
        S.models.delete(b.dataset.model);
      } else S.models.add(b.dataset.model);
      b.setAttribute('aria-pressed', S.models.has(b.dataset.model));
      render();
    });
  }

  function bind() {
    document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openCase(b.dataset.open));
    $('#criterion')?.addEventListener('change', e => {
      S.criterion = e.target.value;
      render();
    });
    $$('[data-page-step]').forEach(b => b.onclick = () => {
      S.tablePage += Number(b.dataset.pageStep);
      render();
    });
    $$('[data-sankey]').forEach(b => b.onchange = () => {
      S.sankeyModels[Number(b.dataset.sankey)] = b.value;
      render();
    });
    $$('[data-route]').forEach(b => {
      const activate = () => {
        const g = window.currentRoutes[Number(b.dataset.route)];
        $('#route-detail').innerHTML = `<p><strong>${g.count} pairs · ${esc(g.states.join(' → '))}</strong></p>` + g.ids.map(id => link(D.cases.find(c => c.case_id === id), D.cases.find(c => c.case_id === id).project_id + ' · ' + D.cases.find(c => c.case_id === id).outcome_name)).join('<br>');
        $('#route-detail').querySelectorAll('[data-open]').forEach(x => x.onclick = () => openCase(x.dataset.open));
      };
      b.onclick = activate;
      b.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      };
    });
  }
  $$('[data-page]').forEach(b => b.onclick = () => {
    S.page = b.dataset.page;
    render();
  });
  let timer;
  $('#search').oninput = e => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      S.query = e.target.value.trim();
      S.tablePage = 0;
      render();
    }, 120);
  };
  for (const [id, key] of [
      ['country', 'country'],
      ['scope', 'scope'],
      ['class-filter', 'classFilter'],
      ['case-filter', 'filter']
    ]) $('#' + id).onchange = e => {
    S[key] = e.target.value;
    S.tablePage = 0;
    render();
  };
  $('#reset').onclick = () => {
    Object.assign(S, {
      query: '',
      country: '',
      scope: 'all',
      classFilter: '',
      filter: 'all',
      tablePage: 0
    });
    $('#search').value = '';
    $('#country').value = '';
    $('#scope').value = 'all';
    $('#class-filter').value = '';
    $('#case-filter').value = 'all';
    render();
  };
  $('#close-case').onclick = () => $('#case-dialog').close();
  $('#export-csv').onclick = csv;
  $('#import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async e => {
    try {
      D = validate(JSON.parse(await e.target.files[0].text()));
      populate();
      render();
    } catch (err) {
      $('#notice').hidden = false;
      $('#notice').textContent = err.message;
    }
  };
  $('#refresh').onclick = async () => {
    try {
      const r = await fetch('./data.json?v=' + Date.now(), {
        cache: 'no-store'
      });
      if (!r.ok) throw Error('HTTP ' + r.status);
      D = validate(await r.json());
      populate();
      render();
    } catch (err) {
      $('#notice').hidden = false;
      $('#notice').textContent = 'Reload failed: ' + err.message;
    }
  };
  validate(D);
  populate();
  render();
  window.REALDashboard = {
    getData: () => D,
    getFilteredCases: filtered,
    openCase,
    render,
    state: S
  };
})();
