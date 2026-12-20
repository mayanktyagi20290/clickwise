// Shareable Weekly owner summary: the summary itself travels inside the link, after the #, so no server keeps it
// and the browser never sends that part to one. Pure functions, used by the app (to make the link) and by
// share.html (to read it). Everything read from a link is checked again: plain text only, limited lengths.
(function () {
  'use strict';
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const LIM = { site: 100, text: 400, list: 3, note: 200 };
  const ISO = /^\d{4}-\d{2}-\d{2}$/;

  function utf8(s) { const out = []; const e = unescape(encodeURIComponent(s)); for (let i = 0; i < e.length; i++) out.push(e.charCodeAt(i)); return out; }
  function fromUtf8(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return decodeURIComponent(escape(s)); }
  function b64(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < bytes.length ? B64[n >> 6 & 63] : '') + (i + 2 < bytes.length ? B64[n & 63] : '');
    }
    return out;
  }
  function unb64(s) {
    if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) throw new Error('bad');
    const bytes = [];
    for (let i = 0; i < s.length; i += 4) {
      const c = [0, 1, 2, 3].map(k => i + k < s.length ? B64.indexOf(s[i + k]) : 0);
      const n = c[0] << 18 | c[1] << 12 | c[2] << 6 | c[3];
      bytes.push(n >> 16 & 255); if (i + 2 < s.length) bytes.push(n >> 8 & 255); if (i + 3 < s.length) bytes.push(n & 255);
    }
    return bytes;
  }

  const txt = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '';
  const day = v => { if (typeof v !== 'string' || !ISO.test(v)) return null; const t = Date.parse(v + 'T00:00:00Z'); return isFinite(t) && new Date(t).toISOString().slice(0, 10) === v ? v : null; };
  const num = v => typeof v === 'number' && isFinite(v) ? v : null;
  const list = l => Array.isArray(l) ? l.map(x => txt(typeof x === 'string' ? x : x && x.text, LIM.text)).filter(Boolean).slice(0, LIM.list) : [];
  function clean(p) {
    if (!p || typeof p !== 'object' || p.v !== 1) return null;
    const w = p.week && typeof p.week === 'object' ? p.week : {};
    const out = {
      v: 1, site: txt(p.site, LIM.site), start: day(p.start), end: day(p.end), made: day(p.made),
      week: day(w.start) && day(w.end) ? { start: w.start, end: w.end, clicks: num(w.clicks), prevClicks: num(w.prevClicks), change: num(w.change) } : null,
      wins: list(p.wins), risks: list(p.risks), decisions: list(p.decisions), note: txt(p.note, LIM.note), sample: p.sample === true
    };
    return out.site ? out : null;
  }

  // From the summary built in decide.js (S) and the loaded data (D) to what goes in the link.
  function payload(S, D, today) {
    const w = S && S.week;
    return clean({
      v: 1, site: D.site, start: D.start, end: D.end, made: today, sample: D.source === 'demo',
      week: w ? { start: w.start, end: w.end, clicks: w.cur.clicks, prevClicks: w.prev.clicks, change: w.change.clicks } : null,
      wins: S.wins, risks: S.risks, decisions: S.decisions
    });
  }
  function encode(p) { const c = clean(p); if (!c) throw new Error('Nothing to share.'); return b64(utf8(JSON.stringify(c))); }
  function decode(s) { try { return clean(JSON.parse(fromUtf8(unb64(String(s || ''))))); } catch (e) { return null; } }
  // share.html?#s=…  (base is the folder the app is served from)
  function url(base, p) { return String(base).replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'share.html#s=' + encode(p); }
  function read(hash) { const m = /(?:^#|&)s=([A-Za-z0-9_-]+)/.exec(String(hash || '')); return m ? decode(m[1]) : null; }

  window.CW_SHARE = { LIM, clean, payload, encode, decode, url, read };
})();
