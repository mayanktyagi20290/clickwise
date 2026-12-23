// Evergreen pages and traffic risk (#evergreen); logic in evergreen.js. Nothing is stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_EVERGREEN || !window.CW_SEASONS) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_EVERGREEN, fmtN = CW.fmtN;
  const addD = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const risk = c => {
    if (!c) return '';
    const word = { high: ['risk', 'High: a few pages hold the traffic'], medium: ['watch', 'Medium'], low: ['gain', 'Low: traffic is well spread'] }[c.level];
    return `<div class="strip">${ui.stat(c.top10.toFixed(0) + '%', 'of page clicks from the top 10 pages')}${ui.stat(c.top1.toFixed(0) + '%', `from the top 1% (${fmtN(c.onePct)} page${c.onePct === 1 ? '' : 's'})`)}${ui.stat(fmtN(c.clicked), `of ${fmtN(c.pages)} pages got a click`)}</div>
      <section class="panel"><p><span class="tag ${word[0]}">Risk ${esc(word[1])}</span> A rough rule: under 30 to 40% on the top pages is comfortable. Above that, one ranking drop hurts a lot.</p></section>`;
  };
  V.evergreen = (A, D) => {
    const S = window.CW_SOURCE;
    const head = ui.head('Evergreen & traffic risk', 'Pages that bring steady clicks month after month, and how much of your traffic rests on a few pages. Search Console data only.');
    const top = head + risk(X.concentration(A.P));
    if (!S || !S.history || !S.latest) return { html: top + '<section class="panel"><p class="empty">Evergreen pages need month-by-month history. Connect Search Console (or open the sample) to see them.</p></section>' };
    const earliest = S.kind === 'api' && S.earliest ? S.earliest : addD(S.latest, -480);
    const months = window.CW_SEASONS.months(S.latest, earliest).slice(-14);
    const html = top + '<div id="eg-body"><section class="panel"><p class="flat">Loading monthly page clicks…</p></section></div>';
    const mount = () => {
      S.history('page', months).then(per => {
        const el = document.getElementById('eg-body'); if (!el) return;
        const R = X.detect(months.map((m, i) => ({ s: m.s, e: m.e, rows: per[i] && per[i].rows })));
        if (!R.ready) { el.innerHTML = `<section class="panel"><p class="empty">Needs 6 full months of data; ${R.months} found.</p></section>`; return; }
        const cols = [
          { k: 'path', l: 'Page', cls: 'u', f: r => ui.urlCell(r.p, r.path), csv: r => r.p },
          { k: 'avg', l: 'Clicks / month', r: 1, f: r => fmtN(r.avg), csv: r => Math.round(r.avg) },
          { k: 'cv', l: 'Variation', r: 1, f: r => (r.cv * 100).toFixed(0) + '%', csv: r => (r.cv * 100).toFixed(0) },
          { k: 'change', l: 'Last 3 vs first 3 months', r: 1, f: r => `<span class="${r.change >= 0 ? 'up' : 'down'}">${r.change >= 0 ? '▲' : '▼'} ${Math.abs(r.change).toFixed(0)}%</span>`, csv: r => Math.round(r.change) },
          { k: 'year', l: 'Year in address', r: 1, f: r => r.year || '—' },
          { k: 'fix', l: 'What to do', sort: false, f: r => esc(r.fix) }
        ];
        el.innerHTML = `<section class="panel"><div class="panel-h"><h2>Evergreen pages (${R.pages.length})</h2><p>Clicks in every one of ${R.months} full months, at least 10 a month on average, varying by 35% or less.</p></div>
          ${ui.table('t-eg', cols, R.pages, { sort: 'avg', file: 'evergreen-pages', pageSize: 25, empty: 'No page has been this steady.' })}</section>`;
        ui.drawTable('t-eg');
      }, err => { const el = document.getElementById('eg-body'); if (el) el.innerHTML = `<section class="panel"><p class="flat">Could not load page history: ${esc(err && err.message || String(err))}</p></section>`; });
    };
    return { html, mount };
  };
})();
