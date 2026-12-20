// Tests for ready-to-paste fixes and missing words (draft.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'draft.js']);
const X = W.CW_DRAFT;
const qp = (q, p, impr, pos, clicks) => ({ q, p, impr, pos, clicks: clicks || 0 });
const D = { QP: [
  qp('best hiking boots', 'https://www.acme.test/boots/', 900, 6, 20), qp('waterproof hiking boots', 'https://acme.test/boots', 500, 8),
  qp('how to choose hiking boots', 'http://acme.test/boots', 300, 9), qp('acme boots', 'https://acme.test/boots', 800, 1, 300),
  qp('best hiking boots', 'https://acme.test/boots', 100, 5, 4), qp('trail map', 'https://acme.test/map', 400, 3)
] };
const isBrand = s => /acme/.test(s);

test('page searches: same page across protocol, www and trailing slash; brand left out; merged and sorted', () => {
  const r = X.pageQueries(D, 'https://acme.test/boots', { isBrand });
  assert.deep(r.map(x => x.q), ['best hiking boots', 'waterproof hiking boots', 'how to choose hiking boots']);
  assert.equal(r[0].impr, 1000); assert.equal(r[0].clicks, 24); assert.near(r[0].pos, 5.9, 1e-9);
});
test('reads title, meta, headings and text from HTML, ignoring scripts, styles and comments', () => {
  const pg = X.textFromHtml('<html><head><title>Boots &amp; more</title><meta content="All about boots" name="description"><script>var waterproof=1</script></head><body><!-- waterproof --><h1>Hiking <b>boots</b></h1><style>.waterproof{}</style><p>Pick the right pair.</p></body></html>');
  assert.equal(pg.title, 'Boots & more'); assert.equal(pg.meta, 'All about boots');
  assert.deep(pg.headings, [{ level: 1, text: 'Hiking boots' }]);
  assert.ok(!/waterproof/.test(pg.text) && /Pick the right pair/.test(pg.text));
});
test('missing words: per search, weighted by impressions, plurals match', () => {
  const qs = X.pageQueries(D, 'https://acme.test/boots', { isBrand });
  const m = X.missing(qs, { title: 'Best hiking boot guide', meta: '', headings: [], text: '' });
  assert.equal(m.total, 3); assert.equal(m.covered, 1);
  assert.deep(m.words.map(w => w.w), ['waterproof', 'choose']);
  assert.equal(m.words[0].impr, 500);
  assert.ok(m.queries.every(r => !r.none));
  assert.near(m.coveredShare, 1000 / 1800, 1e-9);
  const b = X.brief(m);
  assert.ok(/waterproof, choose/.test(b[0]) && /1 of 3 searches/.test(b[b.length - 1]));
});
test('missing words: a search with none of its words on the page is flagged; brand words ignored', () => {
  const m = X.missing([{ q: 'acme trail map', impr: 50 }], { text: 'boots only' }, { isBrandWord: w => w === 'acme' });
  assert.deep(m.queries[0].missing, ['trail', 'map']); assert.equal(m.queries[0].none, true);
  assert.ok(/never mentions: “acme trail map”/.test(X.brief(m)[1]));
});
test('address words for when the page cannot be read', () => {
  assert.equal(X.addressWords('https://acme.test/guides/best-hiking-boots.html'), 'guides best hiking boots');
});
test('template draft uses only the searches: lengths in range, question search becomes the FAQ, facts left in brackets', () => {
  const qs = X.pageQueries(D, 'https://acme.test/boots', { isBrand });
  const d = X.templateDraft({ queries: qs, site: 'acme.test' });
  assert.equal(d.source, 'template');
  assert.ok(d.title.length <= 60 && /^Best Hiking Boots/.test(d.title) && /\| Acme$/.test(d.title), d.title);
  assert.ok(d.meta.length <= 160 && /best hiking boots/.test(d.meta) && /waterproof hiking boots/.test(d.meta), d.meta);
  assert.equal(d.faq.q, 'How to choose hiking boots?');
  assert.ok(/^\[/.test(d.faq.a) && !/\d/.test(d.faq.a.replace(/40 to 60/, '')));
  assert.ok(X.check(d).some(n => /square brackets/.test(n)));
  const s = JSON.parse(X.faqSchema(d)); assert.equal(s['@type'], 'FAQPage'); assert.equal(s.mainEntity[0].name, d.faq.q);
});
test('template draft: the action\'s own search leads; no searches → nothing to draft', () => {
  const d = X.templateDraft({ queries: [{ q: 'trail map', impr: 5 }], query: 'free trail map download', site: 'sc-domain:acme.test' });
  assert.ok(/^Free Trail Map Download/.test(d.title));
  assert.equal(d.faq.q, 'What should you know about free trail map download?');
  assert.equal(X.templateDraft({ queries: [], site: 'acme.test' }), null);
});
test('prompt carries the searches, the missing words and the no-invented-facts rule', () => {
  const p = X.prompt({ url: 'https://acme.test/boots', queries: [{ q: 'best hiking boots', impr: 900, pos: 6 }], missing: ['waterproof'], page: null });
  assert.ok(/"best hiking boots" \(900 impressions, position 6\.0\)/.test(p) && /waterproof/.test(p) && /Do not invent/.test(p) && /PAGE TEXT: not available/.test(p));
});
test('AI reply is parsed from JSON, with or without wrapping text; em dashes removed; bad replies rejected', () => {
  const d = X.parseAI('Sure!\n```json\n{"title":"Best Hiking Boots — 2026","meta":"m","faq_question":"q?","faq_answer":"a"}\n```');
  assert.equal(d.title, 'Best Hiking Boots, 2026'); assert.equal(d.faq.q, 'q?');
  assert.equal(X.parseAI('{"title":"x"}'), null); assert.equal(X.parseAI('no json'), null);
});
test('demo data: every Today-style page has searches and a draft within limits', () => {
  const Dd = W.CW_DEMO ? W.CW_DEMO.build ? W.CW_DEMO.build() : null : null;
  if (!Dd) return;
  const pages = [...new Set(Dd.QP.map(r => r.p))].slice(0, 20);
  pages.forEach(p => { const qs = X.pageQueries(Dd, p, { isBrand: s => /trailcraft/.test(s) }); if (!qs.length) return; const d = X.templateDraft({ queries: qs, site: Dd.site }); assert.ok(d.title.length <= 60 && d.meta.length <= 160, p); });
});
report('draft');
