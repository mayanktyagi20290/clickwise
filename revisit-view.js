// Dashboard card "Since your last visit" (logic in revisit.js): what changed since the user last opened this site,
// a drop alert when the last 7 days fell clearly, and a weekly calendar reminder to come back.
// One snapshot per site is kept in this browser (cw:visit:<site>): the visit day, the last day with data, the last
// 7 days' site totals and the ids of Today's 5 actions. No queries, pages or other search data are stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_REVISIT) return;
  const { esc } = window.CW_VIEWS;
  const R = window.CW_REVISIT, CW = window.CW, fmtN = CW.fmtN;
  const G = () => window.CW_GROWTH, T = () => window.CW_TODAY, DV = () => window.CW_DECIDEVIEW;
  const fmtD = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
  const pct = v => v == null || !isFinite(v) ? '' : `<span class="db-chip ${Math.abs(v) < 1 ? '' : v > 0 ? 'up' : 'dn'}">${v > 0 ? '+' : ''}${Math.round(v)}%</span>`;
  const key = site => 'cw:visit:' + (site || 'site');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function read(site) { try { return JSON.parse(localStorage.getItem(key(site))) || {}; } catch (e) { return {}; } }
  function write(site, v) { try { localStorage.setItem(key(site), JSON.stringify(v)); } catch (e) { } }

  function actionIds(A, D) {
    try { const P = G() ? G().prio(A, D) : null, isMoney = DV() ? DV().isMoneyFor(D.site) : null; return P && T() ? T().pick(P, 5, isMoney).map(r => r.id) : []; } catch (e) { return []; }
  }
  // The sample site never changes, so it shows the comparison a returning user would see: the same data
  // as it stood 7 days earlier, without Today's 5 actions (those need the whole period).
  function demoPrev(D) {
    const C = (D.C || []).slice(0, -7);
    if (C.length < 7) return null;
    const s = R.snapshot({ C, end: C[C.length - 1].d }, [], C[C.length - 1].d);
    return s;
  }
  // computed once per analysis, so re-rendering the dashboard doesn't move "last" to "prev" twice
  const CACHE = new WeakMap();
  function state(A, D) {
    const hit = CACHE.get(A); if (hit) return hit;
    const cur = R.snapshot(D, actionIds(A, D), today());
    let prev = null, first = false;
    if (D.source === 'demo') prev = demoPrev(D);
    else {
      const next = R.remember(read(D.site), cur);
      write(D.site, next);
      prev = next.prev; first = !next.prev;
    }
    const s = { cur, prev, first, since: R.since(prev, cur), drop: R.drop(D.C) };
    CACHE.set(A, s); return s;
  }

  function brandNote() {
    const O = window.CW_ONBOARD, g = O && O.guessed();
    if (!g) return '';
    const t = g.terms.length ? `Searches containing ${g.terms.map(x => `“${esc(x)}”`).join(', ')} count as <b>brand</b> searches, guessed from your site's name.` : 'No brand name was guessed, so every search counts as non-brand.';
    const sug = g.suggest.length ? ` Searches that look like your name: ${g.suggest.slice(0, 5).map(x => `“${esc(x)}”`).join(', ')}.` : '';
    return `<div class="rv-note" id="rv-brand"><span>${t}${sug}</span><span class="rv-acts"><button type="button" class="btn-link" data-rv-brand="ok">Looks right</button><button type="button" class="btn-link" data-rv-brand="edit">Edit brand names</button></span></div>`;
  }

  function card(A, D) {
    const s = state(A, D), x = s.since, dr = s.drop;
    const alert = dr ? `<a class="rv-alert" href="#why"><b>Clicks fell ${Math.round(-dr.change)}% in the last 7 days</b> (${esc(fmtD(dr.start))} – ${esc(fmtD(dr.end))}): ${fmtN(dr.clicks)} against ${fmtN(dr.prevClicks)} the week before. See why traffic changed →</a>` : '';
    let body;
    if (x) {
      const rows = [`<li>New data: <b>${x.newDays} ${x.newDays === 1 ? 'day' : 'days'}</b> since ${D.source === 'demo' ? 'a visit a week ago' : 'your visit on ' + esc(fmtD(x.lastVisit))} (data then ran to ${esc(fmtD(x.lastEnd))}, now to ${esc(fmtD(x.end))}).</li>`];
      if (x.week) rows.push(`<li>Last 7 days: <b class="num">${fmtN(x.week.now)}</b> clicks ${pct(x.week.change)} against the 7 days you last saw (${fmtN(x.week.then)}).</li>`);
      if (x.newActions) rows.push(`<li><b>${x.newActions}</b> new ${x.newActions === 1 ? 'item' : 'items'} in Today's 5 actions.</li>`);
      else if (x.newActions === 0) rows.push('<li>Today\'s 5 actions are the same as last time.</li>');
      body = `<ul class="rv-list">${rows.join('')}</ul>`;
    } else if (s.prev && s.prev.end && s.cur.end && s.prev.end >= s.cur.end) {
      body = `<p class="flat">No new Search Console data since your visit on ${esc(fmtD(s.prev.at))}. Google adds a day at a time, usually 2–3 days late.</p>`;
    } else if (D.source === 'file') {
      body = '<p class="flat">Upload next week\'s export, or connect Search Console, and this card shows what changed since today.</p>';
    } else {
      body = '<p class="flat">This is your first visit for this site in this browser. Come back next week and this card shows what changed since today.</p>';
    }
    const cal = D.source === 'demo' ? '' : '<button type="button" class="btn-link" data-rv-ics>Add a weekly reminder to my calendar</button>';
    return `${brandNote()}<section class="db-card rv"><div class="db-h"><h2>Since your last visit${D.source === 'demo' ? ' <small>· sample: compared with a week ago</small>' : ''}</h2>${cal}</div>${alert}${body}<p class="rv-msg" id="rv-msg" role="status"></p></section>`;
  }

  function mount(A, D, root) {
    const v = root || document.getElementById('view'); if (!v) return;
    const msg = t => { const m = v.querySelector('#rv-msg'); if (m) m.textContent = t; };
    v.querySelectorAll('[data-rv-ics]').forEach(b => b.addEventListener('click', () => {
      try {
        const url = location.origin + location.pathname;
        const blob = new Blob([R.ics({ url, site: D.site })], { type: 'text/calendar' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'clickwise-weekly-check.ics';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        msg('Saved clickwise-weekly-check.ics. Open it to add a Monday 9:00 reminder to your calendar.');
      } catch (e) { msg(e.message); }
    }));
    v.querySelectorAll('[data-rv-brand]').forEach(b => b.addEventListener('click', () => {
      const O = window.CW_ONBOARD; if (!O) return;
      if (b.dataset.rvBrand === 'ok') { O.confirm(); const n = v.querySelector('#rv-brand'); if (n) n.remove(); }
      else O.edit();
    }));
  }

  window.CW_REVISITVIEW = { card, mount, state };
})();
