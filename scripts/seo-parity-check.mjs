#!/usr/bin/env node
/**
 * SEO Parity Check
 * ----------------
 * Fetches a sample of public URLs against a running SSR server using the
 * Googlebot Desktop and Googlebot Smartphone user-agents, then diffs the
 * normalised HTML to guard against UA cloaking regressions.
 *
 * The server MUST send the same bytes to both UAs (no UA sniffing, no
 * `*ngIf="deviceWidth ..."` gating in templates). If this script fails,
 * something has reintroduced cloaking.
 *
 * Usage:
 *   # 1. start the SSR server in another terminal:
 *   npm run build:ssr && npm run serve:ssr
 *
 *   # 2. run the check:
 *   npm run seo:parity                    # defaults to http://localhost:4000
 *   BASE_URL=https://nectarplus.health npm run seo:parity
 *
 * Exit code 0 = all URLs byte-identical between the two UAs.
 * Exit code 1 = at least one URL diverged (cloaking detected).
 *
 * Requires Node >= 18 (uses built-in fetch). No external dependencies.
 */

const BASE_URL = (process.env.BASE_URL || 'http://localhost:4000').replace(/\/$/, '');
const CONCURRENCY = Number(process.env.PARITY_CONCURRENCY || 4);
const ONLY = process.env.PARITY_ONLY; // optional substring filter

// Public, indexable URLs across every distinct template/route shape in the
// patient app. Add a representative sample (not the entire catalogue) per
// shape so the check stays fast in CI but still catches any UA-cloaking
// regression on a new template. Auth-gated and `Disallow`'d routes are
// intentionally omitted (see robots.txt).
const URLS = [
  // ── Static / legal ───────────────────────────────────────────────
  '/',
  // /home is intentionally omitted — the SSR layer 301-redirects it to /
  // (collapses duplicate content). Parity is implicitly covered by '/'.
  '/about-us',
  '/contact-us',
  '/privacy-policy',
  '/terms-conditions',

  // ── City home (cityMatcher) ──────────────────────────────────────
  '/delhi',
  '/mumbai',
  '/bengaluru',

  // ── City speciality listings (`:city/:speciality`) ──────────────
  '/delhi/cardiologist',
  '/delhi/dentist',
  '/mumbai/dermatologist',
  '/bengaluru/orthopedist',

  // ── City + speciality + locality (`:city/:speciality/:locality`)
  '/delhi/cardiologist/saket',
  '/mumbai/dentist/andheri',

  // ── Service search (`:city/doctors-for-:service`) ───────────────
  '/delhi/doctors-for-hip-replacement',
  '/mumbai/doctors-for-knee-replacement',

  // ── Treatment landing (`:city/treatment` & sub-paths) ───────────
  '/delhi/treatment',
  '/delhi/treatment/cardiology',

  // ── Hospital / clinic list (`:city/hospitals`, `:city/clinics`) ─
  '/delhi/hospitals',
  '/mumbai/hospitals',
  '/delhi/clinics',

  // ── Hospital / clinic list with locality ────────────────────────
  '/delhi/hospitals/saket',
  '/delhi/clinics/saket',
  // ── Doctor profile (catches mobile-header / sticky-cta DOM gates) ──
  // Uses an obviously-missing slug so SSR returns the 404 template — the
  // template still exercises every device-conditional node in the page,
  // which is what we need for the parity check.
  '/delhi/doctor/parity-check-doctor',
  // ── Medicines module ────────────────────────────────────────────
  '/medicines',
  '/medicines/all-medicines',
];

if (ONLY) {
  for (let i = URLS.length - 1; i >= 0; i--) {
    if (!URLS[i].includes(ONLY)) URLS.splice(i, 1);
  }
}

const UA_DESKTOP =
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const UA_MOBILE =
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/W.X.Y.Z Mobile Safari/537.36 ' +
  '(compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

// Real-browser UAs catch cloaking that targets human visitors as well as
// crawlers (the original audit only covered Googlebot variants).
const UA_DESKTOP_CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const UA_IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) ' +
  'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

// All UA pairs we diff each URL against. Order is [desktop UA, mobile UA].
const UA_PAIRS = [
  { label: 'Googlebot',  desktop: UA_DESKTOP,         mobile: UA_MOBILE },
  { label: 'RealBrowser', desktop: UA_DESKTOP_CHROME, mobile: UA_IPHONE_SAFARI },
];

/**
 * Strip volatile bits that legitimately differ between any two SSR responses
 * (CSP nonces, build hashes inside HTML comments, whitespace, embedded
 * timestamps in TransferState payloads) before diffing.
 *
 * The TransferState JSON blob (`<script id="...-state" type="application/json">`)
 * frequently includes per-render fields like `"time":1777622597205` from
 * backend API responses. Two sequential SSR calls a few ms apart will
 * legitimately differ on those — strip them so they don't trip the check.
 */
function normalize(html) {
  return html
    .replace(/nonce="[^"]*"/g, 'nonce="X"')
    .replace(/<!--[\s\S]*?-->/g, '')
    // Drop volatile numeric timestamps & ids embedded in TransferState JSON
    .replace(/"time"\s*:\s*\d+/g, '"time":0')
    .replace(/"timestamp"\s*:\s*\d+/g, '"timestamp":0')
    .replace(/"createdAt"\s*:\s*"[^"]+"/g, '"createdAt":""')
    .replace(/"updatedAt"\s*:\s*"[^"]+"/g, '"updatedAt":""')
    .replace(/"_v"\s*:\s*\d+/g, '"_v":0')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Find the first ~120 character window where two strings differ, so the
 * failure log points the developer at the regression instead of dumping
 * the entire HTML payload.
 */
function firstDiffSnippet(a, b) {
  const len = Math.min(a.length, b.length);
  let i = 0;
  while (i < len && a[i] === b[i]) i++;
  const start = Math.max(0, i - 40);
  return {
    offset: i,
    desktop: a.slice(start, start + 120),
    mobile: b.slice(start, start + 120),
  };
}

async function fetchText(url, ua) {
  const res = await fetch(url, {
    headers: { 'User-Agent': ua, 'Accept': 'text/html' },
    redirect: 'follow',
  });
  // Accept any 2xx/3xx/4xx — we are diffing the rendered HTML, not asserting
  // status. A doctor-profile URL with a non-existent slug intentionally
  // returns 404 but still exercises the template's device-conditional nodes.
  if (res.status >= 500) {
    throw new Error(`HTTP ${res.status} for ${url} (UA: ${ua.slice(0, 30)}...)`);
  }
  return { html: await res.text(), headers: res.headers };
}

async function check(path) {
  const url = BASE_URL + path;
  // Diff each UA pair sequentially so they hit the SSR cache identically —
  // otherwise the second hit gets a different backend timestamp than the
  // first and flags as a false positive.
  for (const pair of UA_PAIRS) {
    const desktop = await fetchText(url, pair.desktop);
    const mobile = await fetchText(url, pair.mobile);

    // Vary header MUST NOT include `User-Agent` (would tell caches the body
    // can differ between desktop and mobile bots — the textbook cloaking
    // setup we are guarding against).
    const vary = (desktop.headers.get('vary') || '').toLowerCase();
    if (vary.includes('user-agent')) {
      return { path, ok: false, error: `Vary header includes User-Agent ("${desktop.headers.get('vary')}") — cloaking risk` };
    }

    const dn = normalize(desktop.html);
    const mn = normalize(mobile.html);
    if (dn !== mn) {
      const diff = firstDiffSnippet(dn, mn);
      return { path, ok: false, pair: pair.label, diff };
    }
  }

  return { path, ok: true };
}

/**
 * Bounded-concurrency runner so a 25-URL list doesn't open 25 parallel
 * SSR worker forks. Defaults to 4 in-flight requests.
 */
async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) return;
      try {
        results[idx] = await worker(items[idx]);
      } catch (err) {
        results[idx] = { path: items[idx], ok: false, error: err.message };
      }
    }
  });
  await Promise.all(workers);
  return results;
}

(async () => {

  const t0 = Date.now();
  const results = await runWithConcurrency(URLS, CONCURRENCY, check);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  let failed = 0;
  for (const r of results) {
    if (r.error) {
      console.error(`ERROR ${r.path}: ${r.error}`);
      failed++;
    } else if (r.ok) {
    } else {
      console.error(`FAIL  ${r.path} (pair: ${r.pair})`);
      console.error(`      first diff at offset ${r.diff.offset}`);
      console.error(`      desktop: ${r.diff.desktop}`);
      console.error(`      mobile : ${r.diff.mobile}`);
      failed++;
    }
  }

  if (failed === 0) {
    process.exit(0);
  } else {
    console.error(`${failed} of ${URLS.length} URLs diverged. Cloaking detected.`);
    process.exit(1);
  }
})();
