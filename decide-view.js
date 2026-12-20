// Business decisions (#decide) and the dashboard's Weekly owner summary card (logic in decide.js).
// The money-page list is kept in this browser per site, like the watchlist. Everything else is read live from the
// loaded Search Console data; the summary text is built from that data by fixed rules, not by an AI service.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_DECIDE) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const { pctf, range } = ui;
  const CW = window.CW, X = window.CW_DECIDE, fmtN = CW.fmtN;
  const G = () => window.CW_GROWTH, T = () => window.CW_TODAY;
  const rerender = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const fmtD = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
  const chg = (v, unit) => v == null || !isFinite(v) ? '<span class="flat">—</span>' : `<span class="db-chip ${Math.abs(v) < 1 ? '' : v > 0 ? 'up' : 'dn'}">${v > 0 ? '+' : ''}${v.toFixed(unit === 'pts' ? 1 : 0)}${unit === 'pts' ? ' pts' : '%'}</span>`;

  // ── money-page list, per site ──
  const key = site => 'cw:money:' + (site || 'site');
  function money(site) { try { const v = JSON.parse(localStorage.getItem(key(site))); return Array.isArray(v) ? v.map(X.normEntry).filter(Boolean).slice(0, 100) : []; } catch (e) { return []; } }
  function saveMoney(site, list) { try { localStorage.setItem(key(site), JSON.stringify([...new Set(list.map(X.normEntry).filter(Boolean))].slice(0, 100))); return true; } catch (e) { return false; } }
  const isMoneyFor = site => { const l = money(site); return l.length ? X.matcher(l) : null; };

  // everything the page and the card need, from one analysis
  const CACHE = new WeakMap();
  function ctx(A, D) {
    const list = money(D.site), sig = JSON.stringify(list) + '|' + (G() && G().tasks ? G().tasks(D.site).list.length : 0), hit = CACHE.get(A);
    if (hit && hit.sig === sig) return hit.c;
    const isMoney = list.length ? X.matcher(list) : null;
    const P = G() ? G().prio(A, D) : null;
    const actions = T() && P ? T().pick(P, 5, isMoney) : [];
    const c = { list, isMoney, P, actions, money: X.moneyRows(A, D, list), demand: X.demand(A, D), brand: X.brand(A, D), gaps: X.gaps(A, D), aio: window.CW_AIO ? window.CW_AIO.detect(A, D) : null, cannibal: window.CW_CANNIBAL ? window.CW_CANNIBAL.plan(A, D) : null };
    c.summary = X.summary(A, D, c);
    CACHE.set(A, { sig, c });
    return c;
  }

  // ── Weekly owner summary ──
  function summaryHtml(S, compact) {
    const col = (t, cls, l, empty) => `<div class="dc-col ${cls}"><h3>${t}</h3>${l.length ? `<ol>${l.map(x => `<li>${x.link ? `<a href="${esc(x.link)}">${esc(x.text)}</a>` : esc(x.text)}</li>`).join('')}</ol>` : `<p class="flat">${empty}</p>`}</div>`;
    return `<div class="dc-sum${compact ? ' compact' : ''}">${col('3 wins', 'win', S.wins, 'No clear wins in this data yet.')}${col('3 risks', 'risk', S.risks, 'Nothing is falling clearly.')}${col('3 decisions', 'dec', S.decisions, 'No open actions with clicks to gain.')}</div>`;
  }
  const weekLine = S => S.week ? `Last 7 days with data: ${esc(fmtD(S.week.start))} – ${esc(fmtD(S.week.end))}. Searches and topics compare the loaded period with the one before.` : 'Searches and topics compare the loaded period with the one before.';
  function summaryCard(A, D) {
    const c = ctx(A, D);
    return `<section class="db-card dc"><div class="db-h"><h2>Weekly owner summary <small>· from your Search Console data, not AI-generated</small></h2><span class="dc-acts"><button type="button" class="btn-link" data-dc-copy>Copy</button> · <button type="button" class="btn-link" data-dc-share>Share link</button> · <button type="button" class="btn-link" data-dc-pdf>PDF</button> · <a href="#decide">Business decisions</a></span></div>${summaryHtml(c.summary, true)}<p class="td-note">${weekLine(c.summary)}</p></section>`;
  }

  // ── Money pages ──
  function moneySection(A, D, c) {
    const P = c.P, open = P ? P.items.filter(g => (!g.task || ['planned', 'progress'].includes(g.task.status)) && g.impact && (g.impact.hi || 0) > 0) : [];
    const sug = X.suggestMoney(A.P, c.list, 8);
    const rows = c.money.map(m => {
      const one = X.matcher([m.entry]), n = open.filter(g => one(X.pageOf(g))).length;
      return `<tr><td><b>${esc(m.entry)}</b>${m.folder ? `<small class="flat"> folder · ${fmtN(m.pages)} pages</small>` : ''}</td><td class="r num">${fmtN(m.clicks)}</td><td class="r">${m.change ? chg(m.change.clicks) : '<span class="flat">—</span>'}</td><td class="r num">${fmtN(m.impr)}</td><td class="r num">${m.ctr != null ? pctf(m.ctr, 2) : '—'}</td><td class="r num">${m.pos ? m.pos.toFixed(1) : '—'}</td><td class="r num">${m.share != null ? m.share.toFixed(1) + '%' : '—'}</td><td class="r">${n ? `<a href="#priorities">${n} open</a>` : '<span class="flat">0</span>'}</td><td class="r"><button type="button" class="btn-link" data-dc-rm="${esc(m.entry)}" aria-label="Remove ${esc(m.entry)}">Remove</button></td></tr>`;
    }).join('');
    const opts = (A.P || []).slice().sort((a, b) => b.clicks - a.clicks).slice(0, 300).map(r => `<option value="${esc(r.path || CW.pathOf(r.p))}">`).join('');
    return `<section class="panel" id="dc-money"><div class="panel-h"><h2>Money pages</h2><p>Tag the pages that bring in business (pricing, product, contact, demo). Today's 5 actions then put actions on these pages first. End a path with “/” to tag a whole folder. Saved in this browser, for this site only.</p></div>
      <div class="panel-b"><div class="sp-ctl"><input id="dc-in" list="dc-opts" type="search" placeholder="Add a page or folder, e.g. /pricing or /products/" aria-label="Add a money page"><button type="button" class="btn-primary sm" id="dc-add">Add</button><span class="flat" id="dc-msg"></span></div><datalist id="dc-opts">${opts}</datalist>
      ${sug.length ? `<p class="dc-sug"><span class="flat">Looks like money pages:</span> ${sug.map(s => `<button type="button" class="chip-ex" data-dc-add="${esc(s.path)}" title="${fmtN(s.clicks)} clicks">+ ${esc(s.path)}</button>`).join(' ')}</p>` : ''}</div>
      ${rows ? `<div class="tw"><table class="sp-t"><thead><tr><th scope="col">Page or folder</th><th class="r" scope="col">Clicks</th><th class="r" scope="col">vs before</th><th class="r" scope="col">Impressions</th><th class="r" scope="col">CTR</th><th class="r" scope="col">Avg pos</th><th class="r" scope="col">Share of clicks</th><th class="r" scope="col">Actions</th><th class="r" scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="empty">No money pages yet. Add one above, or pick a suggestion.</p>'}</section>`;
  }

  // ── Demand radar ──
  function demandSection(c) {
    const d = c.demand;
    if (!d.ready) return `<section class="panel" id="dc-demand"><div class="panel-h"><h2>Demand radar</h2></div><p class="empty">${esc(d.reason)}</p></section>`;
    const tRow = o => `<tr><td><b>${esc(o.topic)}</b>${o.q.length ? `<small class="flat"> also ${o.q.map(esc).join(' · ')}</small>` : ''}</td><td class="r num">${fmtN(o.impr)}</td><td class="r num">${fmtN(o.pImpr)}</td><td class="r">${o.pImpr ? chg(o.change) : '<span class="tag gain">new</span>'}</td><td class="r num">${fmtN(o.clicks)}</td></tr>`;
    const qRow = r => `<tr><td>${esc(r.q)}</td><td class="r num">${fmtN(r.impr)}</td><td class="r num">${r.pImpr ? fmtN(r.pImpr) : '—'}</td><td class="r num">${r.pos ? r.pos.toFixed(1) : '—'}</td></tr>`;
    const tbl = (h, body, empty) => body ? `<div class="tw"><table class="sp-t"><thead><tr>${h}</tr></thead><tbody>${body}</tbody></table></div>` : `<p class="empty">${empty}</p>`;
    const th = (...l) => l.map((x, i) => `<th scope="col"${i ? ' class="r"' : ''}>${x}</th>`).join('');
    return `<section class="panel" id="dc-demand"><div class="panel-h"><h2>Demand radar</h2><p>Topics and questions where Google showed your site more often than in the previous period. Impressions are the demand Search Console saw for you; no outside search volume is added. Previous-period numbers are scaled to the same number of days.</p></div>
      <h3 class="dc-h3">Growing topics</h3>${tbl(th('Topic (biggest search) and related searches', 'Impressions', 'Before', 'Change', 'Clicks'), d.rising.slice(0, 12).map(tRow).join(''), 'No topic grew clearly.')}
      <div class="dc-two"><div><h3 class="dc-h3">Growing questions</h3>${tbl(th('Question', 'Impressions', 'Before', 'Avg pos'), d.questions.slice(0, 8).map(qRow).join(''), 'No question searches grew clearly.')}</div>
      <div><h3 class="dc-h3">New searches</h3>${tbl(th('Search', 'Impressions', 'Before', 'Avg pos'), d.fresh.slice(0, 8).map(qRow).join(''), 'No new searches with enough impressions.')}${d.capped ? '<p class="td-note">The previous period stopped at its row limit, so some of these may have been there with few impressions.</p>' : ''}</div></div>
      ${d.falling.length ? `<h3 class="dc-h3">Shrinking topics</h3>${tbl(th('Topic (biggest search) and related searches', 'Impressions', 'Before', 'Change', 'Clicks'), d.falling.slice(0, 6).map(tRow).join(''), '')}` : ''}</section>`;
  }

  // ── Brand health ──
  function brandSection(c) {
    const b = c.brand, t = (l, v, ch, unit) => `<div class="db-tile"><span class="db-l">${l}</span><b class="db-v num">${v}</b><div class="db-s">${ch != null ? chg(ch, unit) : ''}</div></div>`;
    return `<section class="panel" id="dc-brand"><div class="panel-h"><h2>Brand health</h2><p>Clicks from people searching your name (brand) against everyone else (non-brand). Non-brand growth means new people are finding the business. Your brand names in Settings decide which searches count as brand.</p></div>
      <p class="dc-verdict ${b.tone}">${esc(b.verdict)}</p>${b.terms ? '' : '<p class="td-note">No brand names are set, so every search counts as non-brand. Add them in Settings.</p>'}
      <div class="db-tiles">${t('Non-brand clicks', fmtN(b.nonBrand), b.change.nonBrand)}${t('Brand clicks', fmtN(b.brand), b.change.brand)}${t('Non-brand share', b.share != null ? b.share.toFixed(1) + '%' : '—', b.change.share, 'pts')}</div>
      <div id="dc-btrend"><p class="flat">${window.CW_SOURCE && window.CW_SOURCE.brandDaily ? 'Loading the week-by-week split…' : 'Connect Search Console to see brand and non-brand week by week. An export has no daily split by search.'}</p></div></section>`;
  }
  function brandTrend(A) {
    const S = window.CW_SOURCE, el = document.getElementById('dc-btrend');
    if (!S || !S.brandDaily || !el || !S.start || !S.end) return;
    S.brandDaily(A.brandRx, S.start, S.end).then(r => {
      if (!el.isConnected) return;
      const wb = X.weekly(r.brand), wo = X.weekly(r.other), lab = wb.map(w => fmtD(w.w) + (w.partial ? '*' : ''));
      if (wb.length < 2) { el.innerHTML = '<p class="flat">Not enough weeks of data for a trend.</p>'; return; }
      el.innerHTML = `<div style="height:220px"><canvas id="dc-bchart" aria-label="Brand and non-brand clicks by week"></canvas></div><p class="td-note">Clicks by week starting Monday. * a week with fewer than 7 days of data. Search Console leaves hidden searches out of both lines.</p>`;
      const om = new Map(wo.map(w => [w.w, w.clicks]));
      ui.chart('dc-bchart', { type: 'line', data: { labels: lab, datasets: [
        { label: 'Non-brand', data: wb.map(w => om.get(w.w) || 0), borderColor: '#22C55E', backgroundColor: 'rgba(34,197,94,.12)', fill: true, tension: .3, pointRadius: 2 },
        { label: 'Brand', data: wb.map(w => w.clicks), borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,.10)', fill: true, tension: .3, pointRadius: 2 }] },
        options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } } });
    }, err => { if (el.isConnected) el.innerHTML = `<p class="flat">Could not load the weekly split: ${esc(err && err.message || String(err))}</p>`; });
  }

  // ── Market gaps ──
  function gapsSection(c) {
    const g = c.gaps;
    const seg = (title, one, list, has, none) => `<div><h3 class="dc-h3">${title}</h3>${!has ? `<p class="empty">${none}</p>` : list.length ? `<div class="tw"><table class="sp-t"><thead><tr><th scope="col">${one}</th><th class="r" scope="col">Impressions</th><th class="r" scope="col">CTR</th><th class="r" scope="col">Avg pos</th><th class="r" scope="col">Untapped clicks/month</th></tr></thead><tbody>${list.slice(0, 6).map(r => `<tr><td><b>${esc(r.name)}</b><small class="flat"> ${esc(r.why)}</small></td><td class="r num">${fmtN(r.impr)}</td><td class="r num">${pctf(r.ctr, 2)} <small class="flat">vs ${pctf(r.avg, 2)}</small></td><td class="r num">${r.pos ? r.pos.toFixed(1) : '—'}</td><td class="r num">${fmtN(r.untapped)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No clear gap: click rates are close to your average.</p>'}</div>`;
    const q = g.queries.length ? `<div class="tw"><table class="sp-t"><thead><tr><th scope="col">Search</th><th class="r" scope="col">Impressions</th><th class="r" scope="col">CTR</th><th class="r" scope="col">Avg pos</th><th class="r" scope="col">Clicks/month to gain</th></tr></thead><tbody>${g.queries.slice(0, 8).map(r => `<tr><td>${esc(r.q)}${r.serp ? ' <span class="tag watch" title="A results-page feature probably takes the clicks">results-page feature</span>' : ''}</td><td class="r num">${fmtN(r.impr)}</td><td class="r num">${pctf(r.ctr, 2)}</td><td class="r num">${r.pos.toFixed(1)}</td><td class="r num">${range(r.lo, r.hi)}</td></tr>`).join('')}</tbody></table></div><p class="td-note"><a href="#ctr">All titles to rewrite</a></p>` : '<p class="empty">No page-one search with a click rate far below its position.</p>';
    return `<section class="panel" id="dc-gaps"><div class="panel-h"><h2>Market gaps</h2><p>Where Google already shows you a lot but people rarely click: untapped demand. Untapped clicks are an estimate: the clicks a month if that country or device clicked at your site's average rate.</p></div>
      <div class="dc-two">${seg('Countries', 'Country', g.countries, g.hasCountries, 'Countries are not in this data. Connect Search Console, or include the Countries sheet in the export.')}${seg('Devices', 'Device', g.devices, g.hasDevices, 'Devices are not in this data.')}</div>
      <h3 class="dc-h3">Searches people see but skip</h3>${q}</section>`;
  }

  // Copies text; where the browser blocks the clipboard, the text is shown in a box to copy by hand.
  function copyOut(b, txt, label, done) {
    const ok = () => { b.textContent = done; setTimeout(() => { b.textContent = label; }, 1800); };
    const manual = () => { window.prompt('Copy this:', txt); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, manual);
    else manual();
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function shareUrl(c, D) { const SH = window.CW_SHARE; return SH ? SH.url(location.href, SH.payload(c.summary, D, today())) : null; }
  function bindCopy(root, c, D) {
    const site = D.site;
    root.querySelectorAll('[data-dc-copy]').forEach(b => b.addEventListener('click', () => copyOut(b, X.summaryText(c.summary, site), 'Copy', 'Copied')));
    // the link holds the summary itself (after the #), so it opens anywhere without Clickwise or a sign-in
    root.querySelectorAll('[data-dc-share]').forEach(b => b.addEventListener('click', () => {
      let u; try { u = shareUrl(c, D); } catch (e) { u = null; }
      if (!u) { b.textContent = 'Could not make a link'; return; }
      copyOut(b, u, 'Share link', 'Link copied');
    }));
    root.querySelectorAll('[data-dc-pdf]').forEach(b => b.addEventListener('click', () => {
      let u; try { u = shareUrl(c, D); } catch (e) { u = null; }
      if (!u) { b.textContent = 'Could not open'; return; }
      // a one-page summary that opens the print dialog, where "Save as PDF" is a destination
      const a = document.createElement('a'); a.href = u.replace('share.html#', 'share.html?print=1#'); a.target = '_blank'; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    }));
  }

  V.decide = (A, D) => {
    const c = ctx(A, D);
    const html = ui.head('Business decisions', 'What your Search Console data means for the business: what people want, how your key pages do, who is finding you and where demand goes untapped. Search Console data only.') +
      `<section class="panel dc" id="dc-summary"><div class="panel-h"><h2>Weekly owner summary <span class="dc-acts"><button type="button" class="btn-link" data-dc-copy>Copy</button> · <button type="button" class="btn-link" data-dc-share>Share link</button> · <button type="button" class="btn-link" data-dc-pdf>PDF</button></span></h2><p>${weekLine(c.summary)} Built from your data by fixed rules, not AI-generated.</p></div>${summaryHtml(c.summary)}</section>` +
      moneySection(A, D, c) + demandSection(c) + brandSection(c) + gapsSection(c);
    return { html, mount: () => {
      const v = document.getElementById('view'); if (!v) return;
      bindCopy(v, c, D);
      const msg = t => { const m = document.getElementById('dc-msg'); if (m) m.textContent = t; };
      const add = val => {
        const e = X.normEntry(val); if (!e) return;
        if (money(D.site).includes(e)) { msg('Already tagged.'); return; }
        if (!saveMoney(D.site, money(D.site).concat(e))) { msg('Could not save in this browser.'); return; }
        rerender();
      };
      const inp = document.getElementById('dc-in');
      const go = document.getElementById('dc-add'); if (go) go.addEventListener('click', () => add(inp.value));
      if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') add(inp.value); });
      v.querySelectorAll('[data-dc-add]').forEach(b => b.addEventListener('click', () => add(b.dataset.dcAdd)));
      v.querySelectorAll('[data-dc-rm]').forEach(b => b.addEventListener('click', () => { saveMoney(D.site, money(D.site).filter(x => x !== b.dataset.dcRm)); rerender(); }));
      brandTrend(A);
      const s = new URLSearchParams((location.hash.split('?')[1]) || '').get('s'), el = s && document.getElementById('dc-' + s);
      if (el) el.scrollIntoView({ block: 'start' });
    } };
  };

  window.CW_DECIDEVIEW = { money, saveMoney, isMoneyFor, ctx, summaryCard, mount(A, D, root) { const v = root || document.getElementById('view'); if (v) bindCopy(v, ctx(A, D), D); } };
})();
