// Clickwise "coming back" logic: what changed since the last visit, a drop alert and a weekly calendar reminder.
// Pure functions: no DOM, no network, no storage. revisit-view.js keeps one small snapshot per site in this browser
// (site totals for the last 7 days with data and the ids of Today's 5 actions), never queries or page rows.
(function () {
  'use strict';
  const DROP = -15;       // % change in the last 7 days against the 7 before that counts as a drop
  const MIN_WEEK = 50;    // clicks the week before needs, so small numbers don't raise alarms
  const sum = (l, k) => l.reduce((s, r) => s + (+r[k] || 0), 0);
  const pc = (a, b) => b ? (a - b) / b * 100 : null;
  const ISO = /^\d{4}-\d{2}-\d{2}$/;

  // Site totals for the last 7 days with data and the 7 before, from the daily rows.
  function weeks(C) {
    const c = (C || []).filter(r => r && ISO.test(r.d)).slice().sort((a, b) => a.d.localeCompare(b.d));
    if (c.length < 7) return null;
    const cur = c.slice(-7), prev = c.length >= 14 ? c.slice(-14, -7) : null;
    const w = { start: cur[0].d, end: cur[6].d, clicks: sum(cur, 'clicks'), impr: sum(cur, 'impr') };
    if (prev) { w.prevClicks = sum(prev, 'clicks'); w.prevImpr = sum(prev, 'impr'); w.change = pc(w.clicks, w.prevClicks); }
    return w;
  }

  // What gets stored for a site after a visit.
  function snapshot(D, actionIds, today) {
    const w = weeks(D.C);
    return { v: 1, at: today, end: D.end || (w && w.end) || null, week: w ? { start: w.start, end: w.end, clicks: w.clicks, impr: w.impr } : null, actions: (actionIds || []).slice(0, 5).map(String) };
  }

  // Stored values come back from browser storage, so each is checked again.
  function clean(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return null;
    const d = v => { if (typeof v !== 'string' || !ISO.test(v)) return null; const t = Date.parse(v + 'T00:00:00Z'); return isFinite(t) && new Date(t).toISOString().slice(0, 10) === v ? v : null; };
    const n = v => typeof v === 'number' && isFinite(v) && v >= 0 ? v : null;
    const w = s.week && typeof s.week === 'object' && d(s.week.start) && d(s.week.end) && n(s.week.clicks) != null ? { start: s.week.start, end: s.week.end, clicks: s.week.clicks, impr: n(s.week.impr) || 0 } : null;
    if (!d(s.at)) return null;
    return { v: 1, at: s.at, end: d(s.end), week: w, actions: Array.isArray(s.actions) ? s.actions.filter(x => typeof x === 'string').slice(0, 5) : [] };
  }

  // Keeps the last snapshot and the one before it. A visit with newer data moves "last" to "prev"; a visit with
  // the same data only refreshes "last", so the comparison stays on screen for the whole week.
  function remember(store, cur) {
    const last = clean(store && store.last), prev = clean(store && store.prev);
    if (!cur.end) return { last, prev };
    if (last && last.end && last.end < cur.end) return { last: cur, prev: last };
    // an older date range chosen on purpose doesn't replace what the user saw most recently
    if (last && last.end && last.end > cur.end) return { last, prev };
    return { last: cur, prev };
  }

  // The comparison shown on the dashboard, or null on a first visit.
  function since(prev, cur) {
    prev = clean(prev);
    if (!prev || !cur || !cur.end || !prev.end || prev.end >= cur.end) return null;
    const out = { lastVisit: prev.at, lastEnd: prev.end, end: cur.end, newDays: Math.round((Date.parse(cur.end) - Date.parse(prev.end)) / 864e5) };
    if (prev.week && cur.week) out.week = { now: cur.week.clicks, then: prev.week.clicks, change: pc(cur.week.clicks, prev.week.clicks), start: cur.week.start, end: cur.week.end, thenStart: prev.week.start, thenEnd: prev.week.end };
    const seen = new Set(prev.actions);
    out.newActions = prev.actions.length ? cur.actions.filter(id => !seen.has(id)).length : null;
    return out;
  }

  // A clear fall in the last 7 days against the 7 before, from site totals.
  function drop(C, opts) {
    const o = Object.assign({ threshold: DROP, min: MIN_WEEK }, opts || {});
    const w = weeks(C);
    if (!w || w.prevClicks == null || w.prevClicks < o.min || w.change == null || w.change > o.threshold) return null;
    return { start: w.start, end: w.end, clicks: w.clicks, prevClicks: w.prevClicks, change: w.change, lost: w.prevClicks - w.clicks };
  }

  // A weekly calendar reminder (.ics), every Monday at 9:00 in the user's own time zone, that links back to the app.
  function nextMonday(from) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const add = (8 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + add); return d;
  }
  const pad = n => String(n).padStart(2, '0');
  const icsText = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  function ics(o) {
    const url = String(o.url || ''), site = String(o.site || 'your site').slice(0, 100), now = o.now || new Date(), start = nextMonday(now);
    if (!/^https:\/\/[^\s]+$/.test(url) && !/^http:\/\/localhost[:/]/.test(url)) throw new Error('A reminder needs the app address.');
    const local = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T090000`;
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clickwise//Weekly check//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      `UID:clickwise-weekly-${icsText(site).replace(/[^a-z0-9.-]/gi, '')}@clickwise`, `DTSTAMP:${stamp}`, `DTSTART:${local(start)}`, 'DURATION:PT15M', 'RRULE:FREQ=WEEKLY;BYDAY=MO',
      `SUMMARY:${icsText('Clickwise: weekly search check for ' + site)}`,
      `DESCRIPTION:${icsText('Open Clickwise, see what changed since last week and pick this week\'s actions: ' + url)}`,
      `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }

  window.CW_REVISIT = { DROP, MIN_WEEK, weeks, snapshot, clean, remember, since, drop, nextMonday, ics };
})();
