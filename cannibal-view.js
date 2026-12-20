// Cannibalisation (#cannibal): searches where two or more of your pages compete, ranked by clicks at stake, with the
// page to keep and a fix for each of the others (logic in cannibal.js). File uploads have no query × page rows, so
// they keep the estimated view from views.js.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_CANNIBAL) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_CANNIBAL, fmtN = CW.fmtN;
  const estimated = V.cannibal;
  const p1 = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1);
  const TONE = { merge: 'risk', canonical: 'watch', retarget: 'watch', link: '', keep: 'gain' };
  const draft = (url, q) => /^https?:\/\//i.test(url) ? `<a class="btn-quiet" href="#fix?page=${encodeURIComponent(url)}${q ? '&q=' + encodeURIComponent(q) : ''}" title="Drafted title, meta and FAQ answer from this page's searches">Draft fix</a>` : '';
  const metrics = p => `${fmtN(p.clicks)} clicks · ${fmtN(p.impr)} impressions · CTR ${ui.pctf(p.ctr)} · position ${p1(p.pos)}`;

  function sub(c) {
    const k = c.keep;
    return `<tr class="sub"><td colspan="7"><div class="cn-fix">
      <div class="cn-row"><span class="tag gain">Keep</span> ${ui.urlCell(k.p, k.path)} <small class="flat">${metrics(k)}</small><div class="cn-why">${esc(k.why)} Strengthen it for “${esc(c.q)}”. ${draft(k.p, c.q)}</div></div>
      ${c.others.map(o => `<div class="cn-row"><span class="tag ${TONE[o.kind]}">${esc({ merge: 'Merge + 301', canonical: 'Add canonical', retarget: 'Re-target', link: 'Internal link', keep: 'Watch' }[o.kind])}</span> ${ui.urlCell(o.p, o.path)} <small class="flat">${metrics(o)}</small>
        <div class="cn-why"><b>${esc(o.action)}</b> ${esc(o.reason)} ${o.kind === 'retarget' ? draft(o.p, o.own) : ''}</div></div>`).join('')}
    </div></td></tr>`;
  }

  V.cannibal = (A, D) => {
    const R = X.plan(A, D);
    if (!R.exact) return estimated(A, D);
    const main = R.cases.filter(c => !c.watchOnly && (c.loss >= 1 || c.sev !== 'low'));
    const rest = R.cases.filter(c => !main.includes(c));
    main.concat(rest).forEach(c => { c.keepPath = c.keep.path; c.nPages = c.others.length + 1; });
    const cols = [
      { k: 'q', l: 'Search', cls: 'q', f: r => esc(r.q) },
      { k: 'loss', l: 'Clicks at stake / month', r: 1, f: r => r.loss >= 1 ? `<span class="lossv">up to ${fmtN(r.loss)}</span>` : '—', csv: r => Math.round(r.loss) },
      { k: 'nPages', l: 'Pages', r: 1 },
      ui.C.clicks, ui.C.impr,
      { k: 'keepPath', l: 'Keep', cls: 'u', f: r => ui.urlCell(r.keep.p, r.keep.path), csv: r => r.keep.p },
      { k: 'label', l: 'Fix for the others', f: r => `<span class="tag ${TONE[r.kind]}">${esc(r.label)}</span>`, csv: r => r.summary + ' ' + r.others.map(o => `${o.path}: ${o.action}`).join(' | ') }
    ];
    const kinds = k => main.filter(c => c.others.some(o => o.kind === k)).length;
    const html = ui.head('Cannibalisation', 'Searches where two or more of your pages each take at least 10% of the impressions, so Google splits rank and clicks between them. Biggest clicks at stake first. Under each search: the page to keep and what to do with the others.') +
      `<div class="strip">${ui.stat(fmtN(main.length), 'searches to fix', 'risk')}${ui.stat('up to ' + fmtN(main.reduce((s, c) => s + c.loss, 0)), 'clicks a month at stake', 'risk')}${ui.stat(fmtN(kinds('merge')), 'merge + 301', 'watch')}${ui.stat(fmtN(kinds('canonical')), 'add canonical', 'watch')}${ui.stat(fmtN(kinds('retarget') + kinds('link')), 're-target or link', '')}</div>
      <section class="panel"><div class="panel-h"><h2>Searches to fix (${main.length})</h2><p>Brand searches, excluded pages and searches with few impressions are left out. A page with a #anchor or ?parameters counts as the same page.</p></div>
        ${ui.table('t-can', cols, main, { sort: 'loss', file: 'cannibalisation-fixes', pageSize: 25, sub, empty: 'No pages competing for the same search. Nice.', searchKeys: ['q', 'keepPath'] })}</section>
      ${rest.length ? `<details class="panel cn-more"><summary><b>Smaller cases and double listings (${rest.length})</b> · few clicks at stake, or both pages already in the top 3</summary>${ui.table('t-can2', cols, rest, { sort: 'impr', file: 'cannibalisation-minor', pageSize: 10, sub })}</details>` : ''}
      <div class="note"><b>Before you change anything.</b> Search for the query and check that both pages really show for it, and that the page to keep answers it. Merges and redirects take a few weeks to settle. Clicks at stake are an upper bound: what the search would get if one page ranked as well as the best of them.</div>`;
    return { html, mount: () => { ui.drawTable('t-can'); if (rest.length) ui.drawTable('t-can2'); } };
  };
})();
