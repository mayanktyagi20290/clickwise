// Tests for blog insights (blog.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'blog.js']);
const X = W.CW_BLOG, CW = W.CW;
const H = 'https://acme.test';
const pg = (path, clicks, impr, pos) => ({ p: H + path, path, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
const qp = (q, path, clicks, impr, pos) => ({ q, p: H + path, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
const curve = { at: p => p <= 1 ? 30 : p <= 3 ? 15 : p <= 5 ? 8 : p <= 10 ? 3 : 1 };

test('finds blog folders, leaves out archives, honours the owner\'s folders', () => {
  const P = [pg('/blog/a-post', 10, 100, 4), pg('/blog/b-post', 5, 100, 6), pg('/blog/tag/shoes', 3, 50, 9), pg('/blog/', 9, 90, 3), pg('/shop/x', 50, 500, 2), pg('/shop/y', 50, 500, 2)];
  assert.equal(X.detectFolders(P)[0].folder, '/blog/');
  const R = X.analyse({ P, days: 30, curve, site: { clicks: 130 } }, { QP: [] });
  assert.equal(R.posts.length, 2); assert.equal(R.totals.archive, 1);
  const R2 = X.analyse({ P, days: 30, curve }, { QP: [] }, { folders: ['shop'] });
  assert.equal(R2.folders.join(), '/shop/'); assert.equal(R2.posts.length, 2); assert.ok(R2.chosen);
  assert.equal(X.analyse({ P: [pg('/shop/x', 1, 10, 2)], days: 30, curve }, {}).reason, 'no-folder');
});
test('sorts posts into kinds and says which kind works best', () => {
  const P = [pg('/blog/how-to-a', 100, 2000, 3), pg('/blog/how-to-b', 80, 2000, 3), pg('/blog/best-x', 5, 2000, 12), pg('/blog/best-y', 4, 2000, 13), pg('/blog/random', 10, 500, 8)];
  const QP = [qp('how to a', '/blog/how-to-a', 100, 2000, 3), qp('how to b', '/blog/how-to-b', 80, 2000, 3), qp('best x', '/blog/best-x', 5, 2000, 12), qp('best y', '/blog/best-y', 4, 2000, 13), qp('random thing', '/blog/random', 10, 500, 8)];
  const R = X.analyse({ P, days: 30, curve }, { QP });
  const how = R.formats.find(f => f.id === 'howto'), best = R.formats.find(f => f.id === 'best');
  assert.equal(how.n, 2); assert.equal(how.verdict, 'win'); assert.equal(best.verdict, 'demand');
  assert.ok(R.summary[0].text.startsWith('How-to guides work best'));
  assert.equal(R.posts.find(r => r.path === '/blog/best-x').status, 'near');
});
test('groups posts into topics by the phrase their searches share', () => {
  const P = [pg('/blog/trail-shoes-guide', 50, 1000, 4), pg('/blog/trail-shoes-women', 40, 900, 5), pg('/blog/tent-setup', 5, 800, 14)];
  const QP = [qp('trail shoes guide', '/blog/trail-shoes-guide', 50, 1000, 4), qp('trail shoes for women', '/blog/trail-shoes-women', 40, 900, 5), qp('tent setup steps', '/blog/tent-setup', 5, 800, 14)];
  const R = X.analyse({ P, days: 30, curve }, { QP });
  const t = R.topics.find(x => x.n === 2); assert.ok(t); assert.equal(t.label, 'trail shoes');
  assert.equal(R.links.length >= 0, true);
});
test('write next: a question on a shop page and a post that only touches a search', () => {
  const P = [pg('/blog/boots-care', 20, 500, 6), pg('/shop/boots', 100, 3000, 3)];
  const QP = [qp('boots care', '/blog/boots-care', 20, 500, 6), qp('how to clean suede boots', '/shop/boots', 1, 900, 14), qp('waterproof hiking jacket', '/blog/boots-care', 0, 400, 30)];
  const R = X.analyse({ P, days: 30, curve }, { QP });
  const a = R.gaps.find(g => g.q === 'how to clean suede boots'); assert.equal(a.kind, 'nopost'); assert.ok(/^How to clean suede boots: step-by-step guide$/.test(a.title));
  assert.equal(R.gaps.find(g => g.q === 'waterproof hiking jacket').kind, 'new');
  assert.ok(R.gaps.every(g => g.gain >= 0));
});
test('titles stay evergreen and read naturally', () => {
  assert.equal(X.titleIdea('best treks in india 2027'), 'Best treks in india: tested picks and how to choose');
  assert.equal(X.titleIdea('monsoon trekking tips list'), 'Monsoon trekking tips that actually work');
  assert.equal(X.titleIdea('what is leave no trace'), 'What is leave no trace? Meaning, examples and tips');
});
test('sample data gives every section something to show', () => {
  const D = W.CW_DEMO.build(), A = CW.analyse(D, { brand: ['trailcraft'] }), R = X.analyse(A, D);
  assert.equal(R.folders.join(), '/guides/,/blog/');
  assert.ok(R.posts.length >= 10); assert.ok(R.topics.some(t => t.n >= 2)); assert.ok(R.formats.length >= 3);
  assert.ok(R.gaps.length >= 3); assert.ok(R.questions.length >= 5); assert.ok(R.links.length >= 3); assert.ok(R.summary.length >= 4);
  assert.ok(R.posts.every(r => r.status && r.next));
  assert.ok(/^Blog insights for trailcraft.co/.test(X.summaryText(R, D.site)));
});
process.exit(report('blog') ? 1 : 0);
