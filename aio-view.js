// AI Overview impact (#aio): searches that kept their rank and impressions but lost clicks (logic in aio.js).
// Read live from the loaded Search Console data; nothing is stored. Every result is labelled a likely sign.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_AIO) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_AIO, fmtN = CW.fmtN;
  const p1 = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1);
  const NOTE = 'A likely sign, not proof. Search Console does not report AI Overviews. These searches kept their rank and impressions but lost clicks, which is what an AI answer above your result usually does. New ads, another site\'s rich result, a title change or a seasonal change in what people want can look the same, so search the top ones on Google before you rework the page.';

  V.aio = (A, D) => {
    const r = X.detect(A, D);
    const head = ui.head('AI Overview impact', 'Searches where you kept your rank and your impressions but lost clicks: the clicks Google\'s AI answers are likely taking, and the pages to rework first. Search Console data only.');
    if (!r.ready) return { html: head + `<section class="panel"><p class="empty">${esc(r.reason)}</p></section>` };
    const tile = (l, v, s) => `<div class="db-tile"><span class="db-l">${l}</span><b class="db-v num">${v}</b><div class="db-s">${s || ''}</div></div>`;
    const tiles = `<div class="db-tiles">${tile('Clicks a month likely lost', fmtN(r.lost), 'at the same rank')}${tile('Searches affected', fmtN(r.rows.length), `${r.rows.filter(x => x.question).length} are questions`)}${tile('Pages to rework', r.hasPages ? fmtN(r.pages.length) : '—', r.hasPages ? '' : 'needs Search Console')}</div>`;
    if (!r.rows.length) return { html: head + `<section class="panel"><p class="dc-verdict gain">No search lost clicks while keeping its rank and impressions. Nothing points to AI answers taking clicks in this period.</p><p class="td-note">${esc(NOTE)}</p></section>` };
    const pages = r.pages.length ? `<div class="tw"><table class="sp-t"><thead><tr><th scope="col">Page</th><th class="r" scope="col">Searches</th><th class="r" scope="col">Clicks/month likely lost</th><th scope="col">What to do</th></tr></thead><tbody>${r.pages.slice(0, 15).map(g => `<tr>
        <td><a href="${esc(g.page.url)}" target="_blank" rel="noopener"><b>${esc(g.page.path)}</b></a><small class="flat"> ${g.q.slice(0, 3).map(q => '“' + esc(q) + '”').join(' · ')}</small></td>
        <td class="r num">${fmtN(g.n)}</td><td class="r num">${fmtN(g.lost)}</td>
        <td>${g.questions ? 'Answer-first summary of 40–60 words, an FAQ for the questions, headings that match how people ask.' : 'Answer-first summary, clear headings, and details an AI summary cannot give (your data, prices, comparisons).'} <a href="#fix?page=${encodeURIComponent(g.page.url)}&q=${encodeURIComponent(g.q[0] || '')}&from=aio">Draft fix</a></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty">Connect Search Console to see which page ranks for each search. An export has no search-to-page data.</p>';
    const rows = r.rows.slice(0, 50).map(x => `<tr>
        <td><b>${esc(x.q)}</b>${x.question ? ' <span class="tag watch">Question</span>' : ''}${x.page ? `<small class="flat"> ${esc(x.page.path)}</small>` : ''}</td>
        <td class="r num">${fmtN(x.pImpr)} → ${fmtN(x.impr)}</td><td class="r num">${p1(x.pPos)} → ${p1(x.pos)}</td>
        <td class="r num">${p1(x.pCtr)}% → ${p1(x.ctr)}%</td><td class="r num"><b>${fmtN(x.lost)}</b></td>
        <td><span class="tag ${x.strength === 'strong' ? 'risk' : 'watch'}" title="${x.strength === 'strong' ? 'CTR fell by half or more while impressions and rank held' : 'CTR fell by 30% or more while impressions and rank held'}">${x.strength === 'strong' ? 'Strong sign' : 'Likely'}</span></td></tr>`).join('');
    const html = head + `<section class="panel"><div class="panel-h"><h2>About ${fmtN(r.lost)} clicks a month likely going to AI answers</h2><p>Compared with the previous period, scaled to the same number of days. Branded searches are left out.</p></div>
      <div class="panel-b">${tiles}<p class="td-note">${esc(NOTE)}</p></div></section>
      <section class="panel" id="aio-pages"><div class="panel-h"><h2>Pages to rework first</h2><p>Ranked by the clicks a month their searches likely lost. Each search also joins your priorities, so Today's 5 actions can pick it up by score and Done tracks the result.</p></div>${pages}</section>
      <section class="panel" id="aio-q"><div class="panel-h"><h2>Searches that lost clicks at the same rank</h2><p>Impressions, position and CTR: previous period → this period. Clicks lost a month = this period's impressions × the CTR drop.</p></div>
      <div class="tw"><table class="sp-t"><thead><tr><th scope="col">Search and page</th><th class="r" scope="col">Impressions</th><th class="r" scope="col">Avg pos</th><th class="r" scope="col">CTR</th><th class="r" scope="col">Clicks/month lost</th><th scope="col">Signal</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${r.capped ? '<p class="td-note">The previous period stopped at its row limit, so smaller searches may be missing from this list.</p>' : ''}</section>`;
    return { html };
  };
})();
