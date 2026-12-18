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
    matchedCriteria: false,
    caseId: null,
    sankeyModels: ['a', 'b', 'final'],
    classMetric: 'strategy_alignment',
    classMatched: false
  };
  const routesByMetric = {};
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

  function criterionBadge(a, key) {
    const row = criterion(a, key);
    if (!a) return '<span class="muted">Not called</span>';
    if (!row) return '<span class="muted">Not scored</span>';
    return row.score === null ? '<span class="missing-label">Unassessable</span>' : `<span class="badge class-${row.score}">${row.score} · ${esc(labels[row.score])}</span>`;
  }

  function comparisonMatrix(c) {
    return `<div class="comparison-summary"><h3>Decisions side by side</h3><p class="notes">Each row is one assessment of this project against this CPF outcome. A blank class remains pending when a required criterion is unassessable.</p><div class="table-scroll"><table class="small-table decision-matrix"><thead><tr><th>Assessment</th><th>Relevance</th>${Object.values(criteria).map(n=>`<th>${esc(n)}</th>`).join('')}<th>Final status</th></tr></thead><tbody>${D.models.map(m=>{const a=answer(c,m.key);return `<tr><th style="border-left:3px solid ${m.color}">${esc(m.name)}</th><td>${a?esc(relevant(a)):'Not called'}</td>${Object.keys(criteria).map(k=>`<td>${criterionBadge(a,k)}</td>`).join('')}<td>${esc(status(a))}</td></tr>`;}).join('')}</tbody></table></div></div>`;
  }

  function readingGuide() {
    return `<article class="panel reading-guide"><h2>How to read an alignment result</h2><div class="information-grid"><section><h3>Relevant</h3><p>A documented project objective or activity has a causal connection to the selected CPF outcome. The connection can be direct, indirect or limited; the criterion scores describe its strength.</p></section><section><h3>Irrelevant</h3><p>The supplied operative design provides no supported causal connection. The explanation and quotations are retained, and this assessment receives no criterion or combined score.</p></section><section><h3>Pending evidence</h3><p>The assessment has finished, but a required criterion lacks supporting evidence. Available scores remain visible. A missing responsiveness score needs a reference period and dated evidence of change or stability.</p></section></div><p class="notes">The unit of comparison is a project–CPF outcome pair. The same project number can appear in several rows because it is assessed separately against several outcomes.</p><button class="text-button" data-go="methodology">Read the workflow and score definitions</button></article>`;
  }

  function criterionAgreement(rows) {
    const matched = rows.filter(c => result(c, 'a').relevance === 'Relevant' && result(c, 'b').relevance === 'Relevant');
    return `<article class="panel"><h2>Agreement on criterion scores</h2><p class="notes">Only pairs that both A and B judged Relevant are compared here: ${matched.length} pairs. Each criterion uses pairs with an available score from both assessors.</p><div class="table-scroll"><table class="small-table"><thead><tr><th>Criterion</th><th>Both scored</th><th>Same score</th><th>Different score</th><th>Exact agreement</th></tr></thead><tbody>${Object.entries(criteria).map(([k,name])=>{const eligible=matched.filter(c=>Number.isInteger(criterion(answer(c,'a'),k)?.score)&&Number.isInteger(criterion(answer(c,'b'),k)?.score));const agree=eligible.filter(c=>criterion(answer(c,'a'),k).score===criterion(answer(c,'b'),k).score).length;return `<tr><th>${esc(name)}</th><td>${eligible.length}</td><td>${agree}</td><td>${eligible.length-agree}</td><td>${eligible.length?pct(agree,eligible.length):'Not assessable in this sample'}</td></tr>`;}).join('')}</tbody></table></div><p class="notes">Agreement describes consistency between the two assessors on the same inputs.</p></article>`;
  }

  function coverage(rows) {
    const countries = [...new Map(rows.map(c => [c.iso3, c.country]))].sort((a, b) => a[1].localeCompare(b[1]));
    return `<article class="panel"><details><summary>Explore coverage by country</summary><p class="notes">Counts describe the available evaluation sample. One project is counted once per country; the pair count includes each selected CPF outcome assessed for that project.</p><div class="table-scroll"><table class="small-table"><thead><tr><th>Country</th><th>Projects</th><th>Selected outcome areas</th><th>Pairs</th><th>Reviewed by C</th></tr></thead><tbody>${countries.map(([iso,name])=>{const cs=rows.filter(c=>c.iso3===iso);return `<tr><th>${esc(name)}</th><td>${new Set(cs.map(c=>c.project_id)).size}</td><td>${new Set(cs.map(c=>c.outcome_name)).size}</td><td>${cs.length}</td><td>${cs.filter(c=>answer(c,'judge')).length}</td></tr>`;}).join('')}</tbody></table></div></details></article>`;
  }

  function scoreGuide() {
    return `<article class="panel score-guide"><h2>From criterion scores to an alignment class</h2><p>The alignment score is the equal-weight mean of the retained or adjudicated criterion scores.</p><div class="score-formula" role="math" aria-label="Alignment score equals 0.25 S plus 0.25 C plus 0.25 R plus 0.25 O">Alignment score = 0.25S + 0.25C + 0.25R + 0.25O</div><div class="information-grid score-tables"><div class="table-scroll"><table class="small-table"><thead><tr><th>Symbol</th><th>Criterion</th><th>Weight</th></tr></thead><tbody>${Object.entries(criteria).map(([k,n],i)=>`<tr><th>${['S','C','R','O'][i]}</th><td>${esc(n)}</td><td>25%</td></tr>`).join('')}</tbody></table></div><div class="table-scroll"><table class="small-table" id="score-thresholds"><thead><tr><th>Unrounded mean</th><th>Class</th></tr></thead><tbody><tr><td>1.00 to below 1.50</td><td>Negligible</td></tr><tr><td>1.50 to below 2.50</td><td>Modest</td></tr><tr><td>2.50 to below 3.50</td><td>Substantial</td></tr><tr><td>3.50 to 4.00</td><td>High</td></tr></tbody></table></div></div><p>All four criteria must be assessable. If any one is missing, the mean and class remain pending and the status is pending evidence; available criterion scores are preserved and weights stay at 25% each. Irrelevant receives no numerical score.</p><p class="notes">Exact midpoint values (1.50, 2.50 and 3.50) enter the higher class. Classification uses the unrounded mean. Each criterion remains visible alongside the combined result.</p></article>`;
  }

  function highlightSource(caseId, docId, start, length) {
    const c = D.cases.find(c => c.case_id === caseId);
    if (!c || ![c.project_document_id, c.cpf_document_id].includes(docId)) return;
    if (S.caseId !== caseId || !$('#case-dialog').open) openCase(caseId);
    const text = D.sources[docId]?.text;
    if (!text || !Number.isInteger(start) || !Number.isInteger(length) || start < 0 || length < 1 || start + length > text.length) return;
    $$('#case-content [data-source-doc]').forEach(card => {
      card.querySelector('.source-text').textContent = D.sources[card.dataset.sourceDoc].text;
    });
    const card = $$('#case-content [data-source-doc]').find(el => el.dataset.sourceDoc === docId);
    if (!card) return;
    card.open = true;
    card.querySelector('.source-text').innerHTML = esc(text.slice(0, start)) + '<mark id="active-quote" tabindex="-1">' + esc(text.slice(start, start + length)) + '</mark>' + esc(text.slice(start + length));
    $('#active-quote').scrollIntoView({
      block: 'center'
    });
    $('#active-quote').focus({
      preventScroll: true
    });
  }

  function quote(q) {
    const source = D.sources[q.document_id],
      start = source ? source.text.indexOf(q.quote) : -1;
    return `<div class="source-quotation"><blockquote>${esc(q.quote)}</blockquote><p class="notes">${esc(source?.kind==='project'?'Project source':'CPF source')} · ${esc(source?.source_filename)}${q.page?' · page '+esc(q.page):''}<br>${esc(q.supports)}</p>${start>=0?`<button class="text-button" data-source-quote="${esc(q.document_id)}" data-source-start="${start}" data-source-length="${q.quote.length}">Show quotation in source text</button>`:''}</div>`;
  }

  function assessment(c, k) {
    const a = answer(c, k),
      m = model(k);
    if (!a) return `<article class="model-card" style="--color:${m.color}"><h3>${esc(m.name)}</h3><p>Not called. The program retained agreement and both assessors' explanations and quotations.</p></article>`;
    const r = a.result,
      firstQuotes = ['project', 'cpf'].map(kind => r.relevance_citations.find(q => D.sources[q.document_id]?.kind === kind)).filter(Boolean);
    return `<article class="model-card" data-assessment-case="${c.case_id}" style="--color:${m.color}"><header><div class="eyebrow">${esc(m.role)}</div><h3>${esc(m.name)}</h3>${badge(a)}</header><h4>Why this relevance decision?</h4><p>${esc(r.relevance_justification)}</p>${firstQuotes.map(quote).join('')}<details><summary>All relevance quotations (${r.relevance_citations.length})</summary>${r.relevance_citations.map(quote).join('')}</details>${r.criteria.map(x=>`<details class="criterion-detail"><summary>${esc(criteria[x.criterion])} ${criterionBadge(a,x.criterion)}</summary><p>${esc(x.explanation)}</p>${x.missing_evidence.length?`<p class="missing">Missing evidence: ${esc(x.missing_evidence.join(' '))}</p>`:''}<h4>Why this score rather than the nearest alternative?</h4><p>${esc(x.nearest_alternative)}</p>${x.citations.map(quote).join('')}</details>`).join('')}${r.criteria.length?`<details><summary>Combined explanation</summary><p>${esc(r.overall_explanation)}</p></details>`:'<p class="notes">The rubric stops at this relevance decision.</p>'}${r.resolution?`<details><summary>Adjudicator: claims accepted and rejected</summary>${r.resolution.map(x=>`<h4>Assessment ${esc(x.assessment_label)}</h4><p>${esc(x.explanation)}</p><p>Accepted: ${esc(x.accepted_claims.join('; ')||'None recorded')}</p><p>Rejected: ${esc(x.rejected_claims.join('; ')||'None recorded')}</p>${x.citations.map(quote).join('')}`).join('')}</details>`:''}</article>`;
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
    return svg + '</svg><div class="chart-legend">' + ms.map(m => `<span style="--color:${m.color}"><i class="swatch"></i>${esc(m.name)} &middot; ${rows.filter(c=>answer(c,m.key)).length} pairs</span>`).join('') + '</div>' + `<details><summary>Exact counts</summary><div class="table-scroll"><table class="small-table"><thead><tr><th>Assessment</th>${categories.map(c=>`<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${ms.map((m,i)=>`<tr><td>${esc(m.name)}</td>${counts[i].map(n=>`<td>${n}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }

  function sankey(rows, metric = 'relevance') {
    const keys = S.sankeyModels,
      isRelevance = metric === 'relevance';
    const state = (c, k) => isRelevance ? relevant(answer(c, k)) : relevant(answer(c, k)) !== 'Relevant' ? relevant(answer(c, k)) : criterion(answer(c, k), metric)?.score ?? 'Unassessable';
    const label = value => typeof value === 'number' ? value + ' · ' + labels[value] : value;
    const included = rows.filter(c => keys.every(k => answer(c, k) && (isRelevance || !S.classMatched || Number.isInteger(state(c, k)))));
    const categories = isRelevance ? ['Relevant', 'Irrelevant', 'Unassessable'] : [1, 2, 3, 4, 'Irrelevant', 'Unassessable'];
    const groups = new Map();
    for (const c of included) {
      const states = keys.map(k => state(c, k)),
        key = states.join('|');
      if (!groups.has(key)) groups.set(key, {
        states,
        count: 0,
        ids: []
      });
      const g = groups.get(key);
      g.count++;
      g.ids.push(c.case_id);
    }
    routesByMetric[metric] = [...groups.values()];
    const title = isRelevance ? 'How relevance decisions compare' : 'Four-class results for Relevant pairs';
    const controls = keys.map((k, i) => `<select aria-label="${isRelevance?'Relevance':'Class'} assessment ${i+1}" ${isRelevance?'data-sankey':'data-class-sankey'}="${i}">${D.models.map(m=>`<option value="${m.key}" ${m.key===k?'selected':''}>${esc(m.name)}</option>`).join('')}</select>`).join('');
    const metricControl = isRelevance ? '' : `<label class="class-metric-label">Criterion <select id="class-sankey-metric">${Object.entries(criteria).map(([k,name])=>`<option value="${k}" ${k===metric?'selected':''}>${esc(name)}</option>`).join('')}</select></label><div class="class-scale-legend">${[1,2,3,4].map(n=>`<span class="badge class-${n}">${n} · ${labels[n]}</span>`).join('')}</div>`;
    const header = `<article class="panel ${isRelevance?'relevance-sankey':'class-sankey'}"><h2>${title}</h2>${metricControl}${isRelevance?'':`<label class="matched-option"><input type="checkbox" id="class-matched-only" ${S.classMatched?'checked':''}> Only assessable Relevant pairs shared by all selected models</label>`}<p class="notes">${included.length} matched pairs. ${isRelevance?'Every selected model must have an assessment.':'Classes 1-4 are scores for Relevant assessments. Irrelevant and Unassessable are separate unscored states. These are criterion results; the combined class still requires all four criteria.'} Select a path to inspect its cases.</p><div class="sankey-controls">${controls}</div>`;
    if (!included.length) return header + '<p class="empty">No matched assessable class results for this selection. Select another criterion to see its four-class results.</p></article>';
    const W = 1100,
      H = isRelevance ? 400 : 610,
      xs = [160, 520, 880],
      top = 75,
      plotHeight = isRelevance ? 260 : 450,
      gap = 24;
    const maxNodes = Math.max(...keys.map(k => new Set(included.map(c => state(c, k))).size));
    const scale = (plotHeight - gap * (maxNodes - 1)) / included.length;
    const nodes = keys.map(k => {
      let y = top;
      const map = new Map();
      for (const category of categories) {
        const n = included.filter(c => state(c, k) === category).length;
        if (n) {
          map.set(category, {
            y,
            h: n * scale,
            offset: 0,
            n
          });
          y += n * scale + gap;
        }
      }
      return map;
    });
    let svg = `<svg class="sankey-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)} across three selected assessments">`;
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
        svg += `<path class="flow-band" data-route="${index}" data-route-metric="${metric}" data-route-count="${g.count}" data-segment="${i}" tabindex="0" role="button" aria-label="${esc(g.states.map(label).join(' to '))}: ${g.count} pairs" d="M ${a} ${ys[i]} C ${mid} ${ys[i]},${mid} ${ys[i+1]},${b} ${ys[i+1]} L ${b} ${ys[i+1]+h} C ${mid} ${ys[i+1]+h},${mid} ${ys[i]+h},${a} ${ys[i]+h} Z" fill="${model(keys[i]).color}" opacity=".25"><title>${esc(g.states.map(label).join(' / '))}: ${g.count} pairs</title></path>`;
      }
    });
    nodes.forEach((map, i) => map.forEach((n, s) => {
      svg += `<rect x="${xs[i]}" y="${n.y}" width="16" height="${n.h}" fill="${model(keys[i]).color}"/><text x="${i===0?xs[i]-10:xs[i]+25}" y="${n.y+n.h/2+5}" text-anchor="${i===0?'end':'start'}">${esc(label(s))} · ${n.n}</text>`;
    }));
    svg += '</svg>';
    return header + (!isRelevance && !included.some(c => keys.some(k => Number.isInteger(state(c, k)))) ? '<p class="clear-note">No scored classes for this criterion: the diagram shows the recorded unscored states.</p>' : '') + `<div class="sankey-scroll">${svg}</div><details><summary>Choose an assessment path</summary><div class="route-choices">${[...groups.values()].map((g,i)=>`<button class="button" data-route="${i}" data-route-metric="${metric}">${esc(g.states.map(label).join(' / '))} · ${g.count}</button>`).join('')}</div></details><div id="${isRelevance?'route-detail':'class-route-detail'}"></div></article>`;
  }

  function example(c, category) {
    const a = answer(c, 'a'),
      b = answer(c, 'b'),
      f = answer(c, 'final');
    const strategy = criterion(f, 'strategy_alignment');
    const explanation = category.startsWith('Strategy alignment') ?
      'This case illustrates the strategy-alignment criterion: ' + strategy.score + ' (' + labels[strategy.score] + '). Review the quoted operative activities and the nearest-alternative explanation. The criterion rating is separate from the combined alignment class.' :
      category === 'Relevance disagreement' ?
      'A selected ' + relevant(a) + ' and B selected ' + relevant(b) + '. The final relevance decision is ' + relevant(f) + '. Compare which operative activity and causal pathway each assessor accepted.' :
      category === 'Agreement retained' ?
      'The assessors agreed on the decisions and criterion scores, with no review trigger. Both explanations and quotation sets were retained.' :
      'The final relevance decision is Irrelevant. Read the source-based explanation for why this project does not establish a supported contribution to the selected outcome.';
    return `<details class="worked-case"><summary><strong>${esc(category)} · ${esc(c.country)} · ${esc(c.project_id)}</strong><span>${esc(c.outcome_name)}</span></summary><div class="worked-body"><h3>${esc(c.project_name)}</h3><p class="example-purpose">${esc(explanation)}</p><div class="mini-flow"><span>Project + CPF</span> → <span>Evidence</span> → <span>A/B relevance screens</span> → <span>Relevant assessments: four criteria</span> → <span>${answer(c,'judge')?'C adjudicates':'Retain agreement'}</span></div><p>${esc(c.outcome_description)}</p>${comparisonMatrix(c)}<p><strong>Final relevance:</strong> ${esc(relevant(answer(c,'final')))}. <strong>Class:</strong> ${esc(status(answer(c,'final')))}.</p><div class="compare-cards">${['a','b',...(answer(c,'judge')?['judge']:[]),'final'].map(k=>assessment(c,k)).join('')}</div>${link(c,'Read supplied source text and organised evidence')}</div></details>`;
  }

  function overview(rows) {
    const finals = rows.map(c => answer(c, 'final')),
      r = finals.filter(a => relevant(a) === 'Relevant').length,
      irr = finals.filter(a => relevant(a) === 'Irrelevant').length,
      pending = finals.filter(a => a.aggregate.status === 'pending_evidence').length,
      reviewed = rows.filter(c => answer(c, 'judge')).length,
      agree = rows.filter(same).length;
    const first = rows.find(c => c.project_id === 'P510448' && c.outcome_name.toLowerCase().includes('learning poverty')) || rows[0];
    const other = first && rows.find(c => c.project_id === first.project_id && c.iso3 === first.iso3 && c.case_id !== first.case_id && criterion(answer(c, 'final'), 'strategy_alignment')?.score === 1);
    const project = first && D.sources[first.project_document_id],
      objective = project?.evidence.outcomes.find(o => o.level === 'pdo')?.description;
    $('#overview-intro').innerHTML = first ? `<article class="panel opening-example"><div class="eyebrow">${other?'ONE PROJECT · TWO OUTCOMES':'ONE PROJECT · ONE OUTCOME'}</div><h2>${esc(first.project_name)}</h2><p class="case-caption">${esc(first.country)} · ${esc(first.project_id)}</p>${objective?`<p>${esc(objective)}</p>`:''}<div class="opening-outcomes">${[first,...(other?[other]:[])].map(c=>`<section class="outcome-example"><div class="eyebrow">CPF OUTCOME</div><h3>${esc(c.outcome_name)}</h3>${badge(answer(c,'final'))}<p><strong>Strategy alignment:</strong> ${criterionBadge(answer(c,'final'),'strategy_alignment')}</p><p>${esc(short(result(c,'final').relevance_justification,550))}</p>${link(c,'Compare the decisions and source quotations')}</section>`).join('')}</div><p class="notes">Relevance establishes a supported connection. The criterion scores describe how strong and appropriate the documented contribution is.</p></article>` : '';
    const categories = [{
      key: 'Relevant',
      label: 'Relevant'
    }, {
      key: 'Irrelevant',
      label: 'Irrelevant'
    }];
    if (rows.some(c => selected().some(m => answer(c, m.key) && result(c, m.key).relevance === null))) categories.push({
      key: 'Unassessable',
      label: 'Unassessable'
    });
    const scoreCategories = [1, 2, 3, 4].map(n => ({
      key: n,
      label: n + ' · ' + labels[n]
    })).concat([{
      key: 'missing',
      label: 'Unassessable'
    }, {
      key: 'gated',
      label: 'Not scored: gate'
    }]);
    const chartRows = S.matchedCriteria ? rows.filter(c => selected().every(m => Number.isInteger(criterion(answer(c, m.key))?.score))) : rows;
    const disagreements = rows.filter(c => !same(c)),
      reviewedDisagreements = disagreements.filter(c => answer(c, 'judge')),
      resolvedRelevant = reviewedDisagreements.filter(c => result(c, 'final').relevance === 'Relevant').length;
    const reasons = new Map();
    for (const c of rows)
      for (const t of c.review_triggers) reasons.set(t, (reasons.get(t) || 0) + 1);
    return `<div class="metrics">${metric('Project–outcome pairs',rows.length,new Set(rows.map(c=>c.iso3+'|'+c.project_id)).size+' projects in '+new Set(rows.map(c=>c.iso3)).size+' countries')}${metric('Relevant / Irrelevant',r+' / '+irr,'Final binary relevance decisions')}${metric('Conditional reviews',reviewed,pct(reviewed,rows.length)+' of these pairs')}${metric('Overall classes pending',pending,'A required criterion lacks evidence')}</div>${readingGuide()}<article class="panel"><h2>Relevance decisions by assessment</h2><p class="notes">A and B assessed every pair. Judge C assessed ${reviewed} triggered pairs. Counts for C therefore use that smaller sample. The workflow result uses retained agreement or adjudication.</p>${distribution(rows,selected(),categories,a=>a?relevant(a):null,'Binary relevance distribution')}</article><article class="panel"><h2>Scores within Relevant pairs</h2><div class="chart-options"><label>Criterion <select id="criterion">${Object.entries(criteria).map(([k,n])=>`<option value="${k}" ${k===S.criterion?'selected':''}>${esc(n)}</option>`).join('')}</select></label><label class="matched-option"><input type="checkbox" id="matched-criteria" ${S.matchedCriteria?'checked':''}> Compare only pairs scored by every selected assessment</label></div><p class="notes">Individual criterion scores are shown here. Unassessable means required evidence is missing; Not scored: gate means the model did not select Relevant.${S.matchedCriteria?' This chart contains '+chartRows.length+' matched assessable pairs.':''}</p>${S.matchedCriteria&&!chartRows.length?'<p class="empty">No matched assessable scores for this criterion and model selection.</p>':distribution(chartRows,selected(),scoreCategories,a=>!a?null:relevant(a)!=='Relevant'?'gated':criterion(a)?.score??'missing','Criterion score distribution')}</article><article class="panel"><h2>What the results show</h2><div class="findings-grid"><section><h3>${disagreements.length} relevance disagreements</h3><p>A and B agree on relevance for ${agree}/${rows.length} pairs (${pct(agree,rows.length)}). Of the ${reviewedDisagreements.length} disagreements reviewed, the final decision is Relevant in ${resolvedRelevant} and Irrelevant in ${reviewedDisagreements.filter(c=>result(c,'final').relevance==='Irrelevant').length}.</p></section><section><h3>${reviewed} cases reviewed</h3><p>Review can be triggered even when relevance agrees, because criterion scores differ or an assessor requests a source-supported check. ${rows.length-reviewed} pairs retain agreement.</p></section><section><h3>${pending} classes await evidence</h3><p>The Relevant pairs retain their available criterion scores. Responsiveness requires a reference period and dated supporting sources. Missing evidence leaves the combined class pending.</p></section></div></article>${sankey(rows)}${sankey(rows,S.classMetric)}<article class="panel"><h2>A/B relevance agreement</h2><p>${agree}/${rows.length} pairs · ${pct(agree,rows.length)}</p><div class="table-scroll"><table class="small-table"><thead><tr><th>A / B</th><th>Relevant</th><th>Irrelevant</th></tr></thead><tbody>${['Relevant','Irrelevant'].map(a=>`<tr><th>${a}</th>${['Relevant','Irrelevant'].map(b=>`<td>${rows.filter(c=>result(c,'a').relevance===a&&result(c,'b').relevance===b).length}</td>`).join('')}</tr>`).join('')}</tbody></table></div></article>${criterionAgreement(rows)}<article class="panel"><details><summary>Why cases were sent to review</summary><p class="notes">A pair can trigger more than one reason, so these counts overlap.</p><div class="table-scroll"><table class="small-table"><thead><tr><th>Reason</th><th>Pairs</th></tr></thead><tbody>${[...reasons].sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<tr><td>${esc(triggerText(t))}</td><td>${n}</td></tr>`).join('')}</tbody></table></div></details></article>${coverage(rows)}`;
  }

  function methodology() {
    const rubric = D.protocol.rubric;
    return `<article class="panel"><h2>What is compared?</h2><p>Each assessment links one project's stated objective and operative activities to one selected outcome in its country's latest CPF. Projects can contribute to several outcomes, and each pair is evaluated separately.</p><div class="information-grid"><section><h3>Project text</h3><p>The supplied project description, intended development change, financed components, activities and beneficiaries.</p></section><section><h3>CPF outcome</h3><p>The outcome's name, description and Theory of Change: the pathway through which the country framework expects the intended change to happen.</p></section><section><h3>Contextual evidence</h3><p>Dated records of changes, stability, restructuring or continued appropriateness, where supplied. These establish whether responsiveness can be assessed over a defined period.</p></section></div></article><article class="panel"><h2>Relevance first, then four equally weighted criteria</h2><div class="method-diagram"><div class="method-input">Project description + selected CPF outcome and pathway + available contextual sources</div><div class="arrow">↓</div><div class="method-input">Organise source-linked evidence; extract intended outcomes and indicators separately</div><div class="arrow">↓</div><div class="review-lanes">${['A','B'].map(x=>`<section><strong>Independent model ${x}</strong><p>1. Relevance screen</p><div class="branches"><div><b>Irrelevant</b><p>Save reasons and quotations. Stop the rubric for this assessor.</p></div><div><b>Relevant</b><p>Separate rubric call: assess four criteria, 1–4 each.</p></div><div><b>Insufficient evidence</b><p>Relevance stays pending with the specific missing evidence recorded.</p></div></div></section>`).join('')}</div><div class="arrow">↓</div><div class="method-input">Compare relevance, criterion scores, evidence sufficiency and source-supported review requests</div><div class="branches"><section><strong>Review needed → Model C</strong><p>Use original sources and anonymised X/Y assessments. Screen relevance, then assess criteria if Relevant. Explain which claims are accepted or rejected with quotations.</p></section><section><strong>No review → retain agreement</strong><p>Keep the agreed decisions and criterion scores. Preserve both complete explanations and both sets of quotations.</p></section></div><div class="arrow">↓</div><div class="method-input">Save relevance and each criterion; compute the equal-weight class only when all four criteria have adequate evidence</div></div></article>${scoreGuide()}<article class="panel"><h2>When is the judge called?</h2><ul><li>A and B disagree on relevance, or on whether relevance has enough evidence.</li><li>Both select Relevant, but any criterion score differs by at least one point.</li><li>One assessor marks a criterion assessable and the other marks it unassessable.</li><li>Either assessor requests review of a specific issue supported by source quotations.</li></ul><p>No random audit is used. Explanations and quotations can differ while the assessors agree on relevance, scores and evidence sufficiency. When called, C makes the final source-based assessment rather than averaging A and B.</p></article><article class="panel"><h2>What does each criterion assess?</h2><div class="scale-grid">${rubric.criteria.map(x=>`<section><h3>${esc(x.name)} · 25%</h3><p>${esc(x.focus)}</p><details><summary>Score definitions 1–4</summary>${Object.entries(x.anchors).map(([n,t])=>`<p><strong>${n} · ${labels[n]}</strong><br>${esc(t)}</p>`).join('')}</details></section>`).join('')}</div></article><article class="panel"><h2>How evidence supports a decision</h2><div class="information-grid"><section><h3>Operative design</h3><p>Credit documented objectives and activities. Separate financed design from background, other projects and proposed future phases.</p></section><section><h3>Outcomes and indicators</h3><p>Outcomes describe intended changes. Indicators describe how progress is measured. An indicator can corroborate a measurable result; its absence alone does not lower a score.</p></section><section><h3>Source quotations</h3><p>Each explanation links to passages from the supplied text. In a case, select “Show quotation in source text” to see the passage in context. Source coverage identifies full documents and extracts.</p></section></div></article><article class="panel"><h2>Assessment roles and settings</h2><p>A and B act as development economists and project-evaluation specialists. They receive the same sources and organised evidence and assess independently. C acts as an independent evaluation adjudicator and reviews anonymised assessments.</p><details><summary>Model settings used for this evaluation</summary><div class="table-scroll"><table class="small-table"><thead><tr><th>Role</th><th>Reasoning / thinking</th><th>Configured output limit</th></tr></thead><tbody>${[['assessor_a','Model A'],['assessor_b','Model B'],['judge','Model C']].map(([key,name])=>{const m=D.protocol.models[key];return `<tr><th>${name}</th><td>${esc(m.settings.reasoning_effort||m.settings.thinking_level||'Configured default')}</td><td>${m.max_output_tokens.toLocaleString()} tokens</td></tr>`;}).join('')}</tbody></table></div><p class="notes">Up to ${D.protocol.concurrency} model calls can run concurrently. Validated evidence extractions can be reused. Responses are checkpointed and validated before the next stage.</p></details></article>`;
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

  function sourcePanel(id, caseId) {
    const s = D.sources[id],
      e = s.evidence,
      covers = {
        full_document: 'Full document',
        project_description_extract: 'Project description extract',
        selected_outcome_extract: 'Selected CPF outcome extract',
        context_extract: 'Context extract'
      };
    const fields = [
      ['development_problem', 'Development problem'],
      ['operative_activities', 'Operative activities'],
      ['country_context', 'Country context'],
      ['documented_changes', 'Documented changes']
    ];
    return `<details class="source-card" data-source-doc="${esc(id)}" data-source-case="${caseId}"><summary>${esc(s.kind==='project'?'Supplied project text':'Supplied CPF outcome text')} · ${esc(s.source_filename)}</summary><p class="notes">Source coverage: ${esc(covers[s.coverage]||s.coverage)}</p><pre class="source-text">${esc(s.text)}</pre><details class="organised-evidence"><summary>Organised evidence, outcomes and indicators</summary>${fields.map(([key,title])=>e[key]?.length?`<h4>${title}</h4>${e[key].map(item=>`<p>${esc(item.text)}</p><details><summary>Source support</summary>${item.citations.map(quote).join('')}</details>`).join('')}`:'').join('')}<h4>Extracted outcomes (${e.outcomes.length})</h4>${e.outcomes.map(o=>`<p><strong>${esc(o.name)}</strong><br>${esc(o.description)}</p><details><summary>Outcome quotations</summary>${o.citations.map(quote).join('')}</details>`).join('')}<h4>Extracted indicators (${e.indicators.length})</h4>${e.indicators.length?`<div class="table-scroll"><table class="small-table"><thead><tr><th>Indicator</th><th>Component</th><th>Baseline</th><th>Target</th><th>Unit / date</th></tr></thead><tbody>${e.indicators.map(i=>`<tr><th>${esc(i.name)}</th><td>${esc(i.component||'Not stated')}</td><td>${esc(i.baseline||'Not stated')}</td><td>${esc(i.target||'Not stated')}</td><td>${esc([i.unit,i.target_date].filter(Boolean).join(' · ')||'Not stated')}</td></tr>`).join('')}</tbody></table></div><details><summary>Indicator quotations</summary>${e.indicators.flatMap(i=>i.citations).map(quote).join('')}</details>`:'<p class="notes">No indicators were extracted from the supplied text.</p>'}${e.limitations.length?`<h4>Source limitations</h4><ul>${e.limitations.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}<details><summary>View evidence JSON</summary><pre class="raw-json">${esc(JSON.stringify(e,null,2))}</pre></details></details></details>`;
  }

  function openCase(id) {
    const c = D.cases.find(c => c.case_id === id);
    if (!c) return;
    S.caseId = id;
    $('#case-title').textContent = c.project_id + ' · ' + c.project_name;
    $('#case-eyebrow').textContent = c.country;
    const siblings = D.cases.filter(x => x.project_id === c.project_id && x.iso3 === c.iso3);
    $('#case-controls').innerHTML = `<label>CPF outcome <select id="case-outcome">${siblings.map(x=>`<option value="${x.case_id}" ${x.case_id===id?'selected':''}>${esc(x.outcome_name)}</option>`).join('')}</select></label><button class="button" id="download-case">Download case JSON</button>`;
    $('#case-content').innerHTML = `<div class="case-body"><h3>${esc(c.outcome_name)}</h3><p>${esc(c.outcome_description)}</p><details><summary>Why review was ${answer(c,'judge')?'called':'not called'}</summary><ul>${c.review_triggers.map(t=>`<li>${esc(triggerText(t))}</li>`).join('')||'<li>Agreement retained; no review trigger.</li>'}</ul></details>${comparisonMatrix(c)}${sourcePanel(c.project_document_id,c.case_id)}${sourcePanel(c.cpf_document_id,c.case_id)}<div class="compare-cards">${D.models.map(m=>assessment(c,m.key)).join('')}</div></div>`;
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
      if (!/^[a-f0-9]{64}$/.test(c.case_id)) throw Error('Invalid case identifier.');
      const project = d.sources[c.project_document_id],
        cpf = d.sources[c.cpf_document_id];
      if (!project || !cpf || project.iso3 !== c.iso3 || cpf.iso3 !== c.iso3 || project.project_id !== c.project_id) throw Error('Source identity mismatch.');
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
    $('#active-summary').textContent = hide ? '' : `${rows.length} project–outcome pairs · ${new Set(rows.map(c=>c.iso3+'|'+c.project_id)).size} projects · ${new Set(rows.map(c=>c.iso3)).size} countries`;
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
    $('#matched-criteria')?.addEventListener('change', e => {
      S.matchedCriteria = e.target.checked;
      render();
    });
    $('#criterion')?.addEventListener('change', e => {
      S.criterion = e.target.value;
      render();
    });
    $$('[data-page-step]').forEach(b => b.onclick = () => {
      S.tablePage += Number(b.dataset.pageStep);
      render();
    });
    $$('[data-sankey], [data-class-sankey]').forEach(b => b.onchange = () => {
      S.sankeyModels[Number(b.dataset.sankey ?? b.dataset.classSankey)] = b.value;
      render();
    });
    $('#class-matched-only')?.addEventListener('change', e => {
      S.classMatched = e.target.checked;
      render();
    });
    $('#class-sankey-metric')?.addEventListener('change', e => {
      S.classMetric = e.target.value;
      render();
    });
    $$('[data-route]').forEach(b => {
      const activate = () => {
        const metric = b.dataset.routeMetric || 'relevance';
        const g = routesByMetric[metric][Number(b.dataset.route)];
        const target = $('#' + (metric === 'relevance' ? 'route-detail' : 'class-route-detail'));
        target.innerHTML = `<p><strong>${g.count} pairs · ${esc(g.states.join(' → '))}</strong></p>` + g.ids.map(id => link(D.cases.find(c => c.case_id === id), D.cases.find(c => c.case_id === id).project_id + ' · ' + D.cases.find(c => c.case_id === id).outcome_name)).join('<br>');
        target.querySelectorAll('[data-open]').forEach(x => x.onclick = () => openCase(x.dataset.open));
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
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) {
      S.page = go.dataset.go;
      render();
      window.scrollTo({
        top: 0
      });
      return;
    }
    const button = e.target.closest('[data-source-quote]');
    if (!button) return;
    const owner = button.closest('[data-assessment-case], [data-source-case]');
    if (!owner) return;
    highlightSource(owner.dataset.assessmentCase || owner.dataset.sourceCase, button.dataset.sourceQuote, Number(button.dataset.sourceStart), Number(button.dataset.sourceLength));
  });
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
