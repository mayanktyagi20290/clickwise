// Content decay (#content-decay): pages whose clicks slid steadily over the last 14 weeks, ranked by clicks a month
// at stake, with the likely cause and a fix (logic in decay.js). Needs Search Console or the sample: an export has
// no page history. Nothing is stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_DECAY) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_DECAY, fmtN = CW.fmtN;
  const f1 = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fd = s => { const d = new Date(s + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  const draft = (url, q) => /^https?:\/\//i.test(url || '') ? `<a class="btn-quiet" href="#fix?page=${encodeURIComponent(url)}${q ? '&q=' + encodeURIComponent(q) : ''}" title="Drafted title, meta and FAQ answer from this page's searches">Draft fix</a>` : '';
  const STAGE = { early: ['watch', 'Early'], fading: ['risk', 'Fading'], steep: ['risk', 'Steep'] };
  // small line of the seven 2-week windows
  function line(c) {
    const W = 84, H = 24, hi = Math.max(...c, 1), lo = Math.min(...c, 0), sp = hi - lo || 1;
    const pts = c.map((v, i) => (i / (c.length - 1) * W).toFixed(1) + ',' + (H - 2 - (v - lo) / sp * (H - 4)).toFixed(1)).join(' ');
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Clicks every 2 weeks: ${c.join(', ')}"><polyline points="${pts}" fill="none" stroke="#ef4444" stroke-width="1.8"/></svg>`;
  }
  let LAST = null; // the latest result, so the searches panel can find its page

  V['content-decay'] = (A, D) => {
    const S = window.CW_SOURCE;
    const head = ui.head('Content decay', 'Pages whose clicks have been sliding steadily for about 3 months, caught before they fall off. Losing ground compares two periods; this looks for a slow, steady slide and leaves one-day drops out. Search Console data only, so causes are likely, not proven.');
    if (!S || !S.history || !S.latest) return { html: head + '<section class="panel"><p class="empty">Content decay needs page history, and an export only has the totals for one period. Connect Search Console (or open the sample) to see it.</p></section>' };
    const W = X.windows(S.latest);
    const html = head + `<div id="cd-body"><section class="panel"><p class="flat">Loading 14 weeks of page clicks (${fd(W.w[0].s)} to ${fd(W.w[6].e)}) and the same weeks a year earlier…</p></section></div>`;
    const mount = () => {
      Promise.all([S.history('page', W.w), S.history('page', W.yoy).catch(() => null)]).then(([per, yoy]) => {
        const el = document.getElementById('cd-body'); if (!el) return;
        // a year ago may be outside the data Search Console keeps: then no seasonal check
        const yOk = yoy && yoy.every(p => p.rows && p.rows.length);
        const R = X.detect(per, yOk ? yoy : null);
        LAST = R;
        el.innerHTML = render(R, W);
        ['t-cd', 't-cd-s'].forEach(id => ui.drawTable(id));
        bind(el, W);
      }, err => { const el = document.getElementById('cd-body'); if (el) el.innerHTML = `<section class="panel"><p class="flat">Could not load page history: ${esc(err && err.message || String(err))}</p></section>`; });
    };
    return { html, mount };
  };

  function render(R, W) {
    const early = R.pages.filter(r => r.stage === 'early').length;
    const strip = `<div class="strip">${ui.stat(fmtN(R.pages.length), 'pages fading', R.pages.length ? 'risk' : '')}${ui.stat(fmtN(R.lost), 'clicks a month at stake', R.lost ? 'risk' : '')}${ui.stat(fmtN(early), 'caught early (down under 30%)', early ? 'watch' : '')}${ui.stat(fmtN(R.seasonal.length), 'seasonal dips set aside')}</div>`;
    R.pages.forEach(r => { r.causeK = r.cause.label; });
    const cols = [
      { k: 'path', l: 'Page', cls: 'u', f: r => ui.urlCell(r.p, r.path), csv: r => r.p },
      { k: 'drop', l: 'Trend', sort: false, f: r => line(r.series), csv: r => r.series.join(' ') },
      { k: 'stage', l: 'Stage', f: r => `<span class="tag ${STAGE[r.stage][0]}">${STAGE[r.stage][1]}</span>` },
      { k: 'early', l: 'Clicks, first 4 wks', r: 1, f: r => fmtN(r.early) },
      { k: 'late', l: 'Clicks, last 4 wks', r: 1, f: r => fmtN(r.late) },
      { k: 'drop', l: 'Change', r: 1, f: r => `<span class="down">▼ ${r.drop.toFixed(0)}%</span>`, csv: r => -Math.round(r.drop) },
      { k: 'lost', l: 'Clicks / month at stake', r: 1, f: r => `<b>${fmtN(r.lost)}</b>`, csv: r => Math.round(r.lost) },
      { k: 'causeK', l: 'Likely cause and fix', sort: false, f: r => `<b>${esc(r.cause.label)}.</b> ${esc(r.cause.why)}<br>${esc(r.cause.fix)}<br><button type="button" class="btn-quiet" data-cdq="${esc(r.p)}">Which searches fell</button> ${r.cause.kind === 'demand' ? '' : draft(r.p)}`, csv: r => r.cause.label + ': ' + r.cause.why + ' ' + r.cause.fix }
    ];
    const scols = [cols[0], cols[1], cols[3], cols[4], cols[5],
      { k: 'yoy', l: 'Same weeks last year', r: 1, f: r => `<span class="down">▼ ${r.yoy.drop.toFixed(0)}%</span> <small class="flat">${fmtN(r.yoy.early)} to ${fmtN(r.yoy.late)}</small>`, csv: r => -Math.round(r.yoy.drop) }];
    const yNote = R.yoyChecked ? '' : '<p class="td-note">The same weeks a year earlier are not in the data, so seasonal dips could not be set apart. Check Seasonal planner before rewriting a seasonal page.</p>';
    const sud = R.sudden ? `<p class="td-note">${R.sudden} page${R.sudden === 1 ? '' : 's'} fell on a single day instead of sliding, so ${R.sudden === 1 ? 'it is' : 'they are'} left out here. See <a href="#why">Why traffic changed</a> for sudden drops.</p>` : '';
    return strip +
      `<section class="panel"><div class="panel-h"><h2>Fading pages (${R.pages.length})</h2><p>Clicks every 2 weeks from ${fd(W.w[0].s)} to ${fd(W.w[6].e)}, ranked by the clicks a month the slide costs (first 4 weeks against the last 4). Pages need ${40}+ clicks in the first 4 weeks and a fall of 15% or more.</p></div>
        ${ui.table('t-cd', cols, R.pages, { sort: 'lost', file: 'content-decay', pageSize: 15, searchKeys: ['path', 'causeK'], empty: 'No page is sliding steadily right now.', filters: [{ key: 'stage', label: 'Stage', options: [['early', 'Early'], ['fading', 'Fading'], ['steep', 'Steep']], test: (r, v) => r.stage === v }] })}
        ${yNote}${sud}<div id="cd-q"></div></section>` +
      (R.seasonal.length ? `<section class="panel"><div class="panel-h"><h2>Seasonal dips, not decay (${R.seasonal.length})</h2><p>These fell just as much over the same weeks last year, so the season is the likely reason. Plan them in <a href="#seasonal">Seasonal planner</a> instead of rewriting them now.</p></div>
        ${ui.table('t-cd-s', scols, R.seasonal, { sort: 'lost', file: 'seasonal-dips', pageSize: 10, search: false })}</section>` : '');
  }

  // which of a page's searches carried the fall (first 4 weeks against the last 4)
  function bind(el, W) {
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-cdq]'); if (!b) return;
      const url = b.dataset.cdq, box = document.getElementById('cd-q'), S = window.CW_SOURCE;
      const pg = LAST && LAST.pages.find(r => r.p === url);
      if (!box || !pg) return;
      box.innerHTML = `<p class="flat">Loading the searches for ${esc(pg.path)}…</p>`;
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      S.history('query', [W.early, W.late], url).then(([a, b2]) => {
        if (!box.isConnected) return;
        const Q = X.queries(a, b2);
        const top = Q.rows.filter(r => r.lost > 0).slice(0, 15);
        const main = Q.main ? `Most of the lost clicks (${Q.main.share.toFixed(0)}%) are on searches where: <b>${esc(Q.main.how.toLowerCase())}</b>.` : 'No single search carried the fall.';
        const rows = top.map(r => `<tr><td class="q">${ui.serp(r.q)}</td><td class="r">${fmtN(r.e.clicks)} → ${fmtN(r.l.clicks)}</td><td class="r">${fmtN(r.e.impr)} → ${fmtN(r.l.impr)}</td><td class="r">${f1(r.e.pos)} → ${f1(r.l.pos)}</td><td>${esc(r.how)}</td><td>${draft(url, r.q)}</td></tr>`).join('');
        box.innerHTML = `<div class="panel-h" style="margin-top:16px"><h3>Searches behind ${ui.urlCell(pg.p, pg.path)}</h3><p>${main} First 4 weeks against the last 4. Search Console hides rare searches, so these may not add up to the page total.</p></div>
          ${top.length ? `<div class="tw"><table><thead><tr><th scope="col">Search</th><th class="r" scope="col">Clicks</th><th class="r" scope="col">Impressions</th><th class="r" scope="col">Position</th><th scope="col">What happened</th><th scope="col"></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="flat">No search lost clicks in the rows Search Console returned.</p>'}`;
      }, err => { if (box.isConnected) box.innerHTML = `<p class="flat">Could not load the searches: ${esc(err && err.message || String(err))}. ${S.kind === 'api' ? '' : 'Page searches need Search Console.'}</p>`; });
    });
  }
})();
