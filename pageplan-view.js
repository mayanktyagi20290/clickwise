// Page plan (#page-plan): one verdict per page (logic in pageplan.js). Nothing is stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_PAGEPLAN) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const fmtN = window.CW.fmtN;
  const LABEL = { protect: ['gain', 'Protect'], title: ['watch', 'Fix title'], update: ['watch', 'Update'], merge: ['risk', 'Merge'], review: ['risk', 'Review'], keep: ['gain', 'Keep'] };
  V['page-plan'] = (A, D) => {
    const rows = window.CW_PAGEPLAN.plan(A.P, D.QP);
    const count = k => rows.filter(r => r.verdict === k).length;
    const head = ui.head('Page plan', 'What to do with each page: protect, fix the title, update, merge or review. Search Console data only; pages with no impressions are not in it.');
    const strip = `<div class="strip">${['protect', 'title', 'update', 'merge', 'review'].map(k => ui.stat(fmtN(count(k)), LABEL[k][1], count(k) ? LABEL[k][0] : '')).join('')}</div>`;
    const cols = [
      { k: 'path', l: 'Page', cls: 'u', f: r => ui.urlCell(r.p, r.path), csv: r => r.p },
      { k: 'verdict', l: 'Verdict', f: r => `<span class="tag ${LABEL[r.verdict][0]}">${LABEL[r.verdict][1]}</span>`, csv: r => LABEL[r.verdict][1] },
      { k: 'clicks', l: 'Clicks', r: 1, f: r => fmtN(r.clicks) }, ui.C.impr, ui.C.ctr, ui.C.pos,
      { k: 'queries', l: 'Searches', r: 1 },
      { k: 'note', l: 'What to do', sort: false, f: r => esc(r.note) + (r.other ? ` <b>Stronger page: ${esc(r.other)}</b>` : '') }
    ];
    const html = head + strip + `<section class="panel">${ui.table('t-plan', cols, rows, { sort: 'clicks', file: 'page-plan', pageSize: 25, searchKeys: ['path', 'topQ'], filters: [{ key: 'verdict', label: 'Verdict', options: Object.keys(LABEL).map(k => [k, LABEL[k][1]]), test: (r, v) => r.verdict === v }] })}</section>`;
    return { html, mount: () => ui.drawTable('t-plan') };
  };
})();
