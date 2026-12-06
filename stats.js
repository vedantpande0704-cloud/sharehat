// Anonymous usage counts for ShareHat: daily totals only. No cookies, no IPs, no message or file data.
// Kept in memory, written to STATS_FILE when set (a Railway volume), and logged once an hour.
const fs = require('fs');

const FILE = process.env.STATS_FILE || '';
const KEEP_DAYS = 120;
let days = {};
try { if (FILE && fs.existsSync(FILE)) days = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { days = {}; }

const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // India date
function bucket() {
  const d = today();
  if (!days[d]) {
    days[d] = { visits: {}, sources: {}, referrers: {}, events: {} };
    const keys = Object.keys(days).sort();
    while (keys.length > KEEP_DAYS) delete days[keys.shift()];
  }
  return days[d];
}
const bump = (obj, key, cap = 40) => {
  if (!(key in obj) && Object.keys(obj).length >= cap) key = 'other';
  obj[key] = (obj[key] || 0) + 1;
};
const clean = (s, n = 24) => String(s || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, n);

/** Count a page view: which page, which campaign (?utm_source= or ?ref=), which site sent them. */
function visit(req) {
  if (/bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless/i.test(req.get('user-agent') || '')) return;
  const b = bucket();
  const p = req.path === '/' ? '/' : '/' + (req.path.split('/')[1] || '');
  bump(b.visits, clean(p, 20) || '/');
  const src = clean(req.query.utm_source || req.query.ref);
  if (src) bump(b.sources, src);
  try {
    const host = new URL(req.get('referer') || '').hostname.replace(/^www\./, '');
    if (host && host !== req.hostname) bump(b.referrers, clean(host, 40));
  } catch { /* no referrer */ }
}
/** Count an app event: room-created, connected, group-made, group-joined, one-tap. */
function event(name) { bump(bucket().events, name); }

function save() { if (!FILE) return; try { fs.writeFileSync(FILE, JSON.stringify(days)); } catch (e) { console.warn('[stats] save failed', e.message); } }
setInterval(save, 10 * 60e3).unref();
setInterval(() => { save(); console.log('[stats]', today(), JSON.stringify(bucket())); }, 3600e3).unref();
process.on('SIGTERM', () => { save(); });

function report(n = 30) {
  return Object.keys(days).sort().slice(-n).map((d) => ({ date: d, ...days[d] }));
}
module.exports = { visit, event, report };
