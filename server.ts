import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import compression from 'compression';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import { readFileSync } from 'node:fs';
import http from 'node:http';

// Re-export AngularAppEngine so the SSR worker can import it from the built server.mjs
export { AngularAppEngine } from '@angular/ssr';

// Prevent uncaught exceptions from crashing the server
process.on('uncaughtException', () => {});

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

const app = express();

// Enable gzip/brotli compression for all responses
app.use(compression());

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
  // Mobile-first / no-cloaking: SSR responses are User-Agent agnostic, so we
  // explicitly do NOT vary on User-Agent. Varying only on Accept-Encoding
  // keeps gzip/brotli negotiation working without telling caches that the
  // body might differ between Googlebot Smartphone and Googlebot Desktop.
  res.setHeader('Vary', 'Accept-Encoding');
  next();
});

// Canonicalisation redirect: collapse trailing slashes (except root) to a
// single non-trailing-slash URL. Prevents Google from indexing both
// `/about-us` and `/about-us/` as duplicates. Query string is preserved.
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const path = req.path;
  if (path.length > 1 && path.endsWith('/')) {
    const trimmed = path.replace(/\/+$/, '') || '/';
    const query = req.url.slice(path.length); // preserves ?... and #... (express strips # already)
    res.redirect(301, trimmed + query);
    return;
  }
  next();
});

// ---------------------------------------------------------------------------
// City alias → canonical city HTTP 301 redirects.
// Mirrors src/app/shared/utils/city-normalizer.ts CITY_ALIASES so that
// non-canonical first-segment cities (e.g. /new-delhi/dentist, /bombay/cardiologist)
// are redirected at the HTTP layer with a real 301 status — not via the
// client-side `canonicalCityRedirectGuard`. This consolidates link equity
// for crawlers and avoids Googlebot indexing alias URLs as duplicates.
// Keep this map in sync with city-normalizer.ts.
// ---------------------------------------------------------------------------
const CITY_ALIAS_TO_CANONICAL: Record<string, string> = (() => {
  const groups: Record<string, string[]> = {
    delhi: ['new-delhi', 'new delhi', 'delhi-ncr', 'delhi ncr', 'ncr', 'east-delhi', 'east delhi'],
    mumbai: ['bombay', 'mumbai-suburban'],
    bengaluru: ['bangalore', 'bangalore-urban'],
    chennai: ['madras'],
    kolkata: ['calcutta'],
    hyderabad: ['secunderabad'],
    pune: ['poona', 'pune-division'],
    ahmedabad: ['amdavad', 'ahemdabad'],
    gurugram: ['gurgaon', 'gurgoan'],
    noida: ['greater-noida', 'greater noida'],
    ghaziabad: ['gaziabad'],
    lucknow: ['lakhnau'],
    kanpur: ['cawnpore'],
    prayagraj: ['allahabad', 'ilahabad'],
    varanasi: ['banaras', 'benares', 'kashi'],
    agra: ['aagra'],
    shimla: ['simla'],
    dehradun: ['dehra-dun', 'dehra dun'],
    haridwar: ['hardwar'],
    rishikesh: ['hrishikesh'],
    jaipur: ['jeypore'],
    jodhpur: ['marwar'],
    udaipur: ['mewar'],
    chandigarh: ['chandigadh'],
    amritsar: ['ambarsar'],
    ludhiana: ['ludhiyana'],
    jalandhar: ['jullundur'],
    jammu: ['dogra'],
    panaji: ['panjim', 'pangim'],
    vadodara: ['baroda'],
    surat: ['suryapur'],
    nagpur: ['nagpore', 'nagpur-division'],
    nashik: ['nasik'],
    aurangabad: ['sambhajinagar'],
    kolhapur: ['kolhapore'],
    thane: ['thaney'],
    'navi-mumbai': ['navi mumbai', 'new-bombay', 'new bombay'],
    thiruvananthapuram: ['trivandrum'],
    kochi: ['cochin', 'ernakulam'],
    kozhikode: ['calicut'],
    thrissur: ['trichur'],
    kollam: ['quilon'],
    mysuru: ['mysore'],
    mangaluru: ['mangalore'],
    hubballi: ['hubli'],
    belagavi: ['belgaum'],
    kalaburagi: ['gulbarga', 'kalaburgi'],
    shivamogga: ['shimoga'],
    tumakuru: ['tumkur'],
    vijayapura: ['bijapur'],
    visakhapatnam: ['vizag', 'visakha'],
    vijayawada: ['bezawada'],
    tirupati: ['tirumala'],
    rajahmundry: ['rajamahendravaram'],
    guntur: ['guntoor'],
    kakinada: ['cocanada'],
    nellore: ['nelluru'],
    warangal: ['orugallu'],
    madurai: ['madura'],
    coimbatore: ['kovai', 'koimbatore'],
    tiruchirappalli: ['trichy', 'trichinopoly'],
    salem: ['sailam'],
    tirunelveli: ['tinnevelly'],
    puducherry: ['pondicherry'],
    thanjavur: ['tanjore'],
    vellore: ['velur'],
    patna: ['pataliputra'],
    ranchi: ['rachi'],
    jamshedpur: ['tatanagar'],
    bhubaneswar: ['bhubaneshwar', 'bhybaneswar'],
    cuttack: ['kataka'],
    guwahati: ['gauhati'],
    siliguri: ['shiliguri'],
    bhopal: ['bhopaal'],
    indore: ['indur'],
    gwalior: ['gwaliar'],
    jabalpur: ['jubbulpore'],
    ujjain: ['ujjayin', 'avanti'],
    raipur: ['raipore'],
    bilaspur: ['bilaspore'],
    puri: ['jagannath-puri', 'jagannath puri'],
    shillong: ['shilong'],
    imphal: ['kangla'],
    agartala: ['agortola'],
    aizawl: ['aijal'],
    itanagar: ['itanager'],
    dimapur: ['dimapar'],
    gangtok: ['gangtak'],
    cuddalore: ['kudalur'],
    srinagar: ['summer-capital'],
  };
  const map: Record<string, string> = {};
  for (const [canonical, aliases] of Object.entries(groups)) {
    for (const alias of aliases) {
      // Store both as-is and with spaces→hyphens so URL segments match
      map[alias.toLowerCase()] = canonical;
      map[alias.toLowerCase().replace(/\s+/g, '-')] = canonical;
    }
  }
  return map;
})();

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const path = req.path;
  if (path === '/' || path.length < 2) return next();

  const query = req.url.slice(path.length);

  // Legacy top-level paths → city-prefixed canonical (HTTP 301).
  // Mirrors patient-routing.module.ts in-app redirects but at HTTP layer
  // so crawlers see a real 301.
  if (path === '/home') {
    // /home renders the same component as / — collapse the duplicate so
    // Google does not index two URLs for identical content.
    res.redirect(301, '/' + query);
    return;
  }
  if (path === '/surgeries' || path.startsWith('/surgeries/')) {
    const rest = path === '/surgeries' ? '' : path.slice('/surgeries'.length);
    res.redirect(301, '/delhi/treatment' + rest + query);
    return;
  }
  if (path === '/treatment' || path.startsWith('/treatment/')) {
    res.redirect(301, '/delhi' + path + query);
    return;
  }

  // City alias 301: take the first path segment, look up canonical.
  const slashIdx = path.indexOf('/', 1);
  const firstSeg = (slashIdx === -1 ? path.slice(1) : path.slice(1, slashIdx)).toLowerCase();
  const canonical = CITY_ALIAS_TO_CANONICAL[firstSeg];
  if (canonical && canonical !== firstSeg) {
    const rest = slashIdx === -1 ? '' : path.slice(slashIdx);
    res.redirect(301, '/' + canonical + rest + query);
    return;
  }

  next();
});

// Path to the SSR worker script (copied by postbuild)
const workerScript = resolve(serverDistFolder, 'ssr-render-worker.mjs');

/**
 * Simple LRU cache for SSR-rendered HTML.
 * Avoids forking a new process for recently-rendered pages.
 * Uses stale-while-revalidate: serves stale content instantly while
 * re-rendering in the background.
 */
const SSR_CACHE_MAX = 200;                  // max cached pages
const SSR_CACHE_TTL_MS = 15 * 60 * 1000;   // 15 minutes fresh
const SSR_CACHE_STALE_MS = 60 * 60 * 1000; // 1 hour stale-while-revalidate window

interface CacheEntry {
  html: string;
  status: number;
  headers: Record<string, string>;
  timestamp: number;
  revalidating?: boolean;
}

const ssrCache = new Map<string, CacheEntry>();

function getCacheKey(url: string): string {
  // Strip protocol+host, cache by path+query only.
  // Lowercase the pathname so /Delhi and /delhi map to the same cache slot
  // (the canonical guard already strips case differences in the rendered HTML).
  // Strip well-known tracking params (utm_*, gclid, fbclid, msclkid, ref,
  // sessionid, mc_*, _ga) so share-link variants share one cache slot
  // instead of evicting organic-traffic entries from the LRU. These params
  // are already Disallow'd in robots.txt so they have no SEO impact.
  try {
    const u = new URL(url);
    const TRACKING_PREFIXES = ['utm_', 'mc_', '_ga'];
    const TRACKING_KEYS = new Set([
      'gclid', 'fbclid', 'msclkid', 'dclid', 'yclid',
      'ref', 'referrer', 'sessionid', 'session_id',
      '_ga', '_gl', 'mc_cid', 'mc_eid',
    ]);
    const keysToDelete: string[] = [];
    u.searchParams.forEach((_v, k) => {
      const lk = k.toLowerCase();
      if (TRACKING_KEYS.has(lk) || TRACKING_PREFIXES.some((p) => lk.startsWith(p))) {
        keysToDelete.push(k);
      }
    });
    keysToDelete.forEach((k) => u.searchParams.delete(k));
    return u.pathname.toLowerCase() + (u.searchParams.toString() ? `?${u.searchParams.toString()}` : '');
  } catch {
    return url;
  }
}

function getCachedResponse(url: string): { entry: CacheEntry; stale: boolean } | null {
  const key = getCacheKey(url);
  const entry = ssrCache.get(key);
  if (!entry) return null;

  const age = Date.now() - entry.timestamp;

  // Beyond stale window — evict
  if (age > SSR_CACHE_STALE_MS) {
    ssrCache.delete(key);
    return null;
  }

  // Move to end (most recently used)
  ssrCache.delete(key);
  ssrCache.set(key, entry);

  // Fresh or stale?
  return { entry, stale: age > SSR_CACHE_TTL_MS };
}

function setCachedResponse(url: string, result: CacheEntry): void {
  const key = getCacheKey(url);
  // Evict oldest if at capacity
  if (ssrCache.size >= SSR_CACHE_MAX) {
    const oldest = ssrCache.keys().next().value;
    if (oldest !== undefined) ssrCache.delete(oldest);
  }
  ssrCache.set(key, result);
}

/**
 * Re-render a page in the background and update the cache.
 * Used for stale-while-revalidate: the user already got the stale page instantly,
 * this refreshes the cache for the next visitor.
 */
function revalidateInBackground(fullUrl: string): void {
  const key = getCacheKey(fullUrl);
  const existing = ssrCache.get(key);
  if (existing?.revalidating) return; // already in progress
  if (existing) existing.revalidating = true;

  renderInWorker(fullUrl, { host: 'localhost' })
    .then((result) => {
      if (!result) return;
      let statusCode = result.status;
      if (result.html?.includes('name="prerender-status-code" content="404"')) {
        statusCode = 404;
      }
      if (statusCode < 500) {
        setCachedResponse(fullUrl, {
          html: result.html,
          status: statusCode,
          headers: result.headers || {},
          timestamp: Date.now(),
        });
      }
    })
    .catch(() => {
      // Revalidation failed — keep stale entry, clear flag
      if (existing) existing.revalidating = false;
    });
}

/**
 * Render a URL in an isolated child process.
 * Each render gets a completely fresh Node.js environment so Angular platform
 * teardown issues don't corrupt state for subsequent requests.
 */
function renderInWorker(
  url: string,
  headers: Record<string, string>
): Promise<{ html: string; status: number; headers: Record<string, string> } | null> {
  return new Promise((resolvePromise, reject) => {
    const child = fork(workerScript, [], {
      env: { ...process.env },
      serialization: 'json',
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });

    let result: any = null;
    let stderr = '';

    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('SSR worker timed out after 20s'));
    }, 20000);

    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
      process.stderr.write(chunk);
    });
    child.stdout?.on('data', (chunk: Buffer) => {
      process.stdout.write(chunk);
    });

    child.on('message', (msg: any) => {
      if (msg?.ready) {
        // Worker is initialized — send the render request
        child.send({ url, headers });
      } else {
        result = msg;
      }
    });

    child.on('exit', (code) => {
      clearTimeout(timeout);
      if (result) {
        resolvePromise(result);
      } else if (result === null) {
        // Worker returned null — no SSR response for this route
        resolvePromise(null);
      } else {
        reject(new Error(`SSR worker exited with code ${code}: ${stderr.slice(0, 500)}`));
      }
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

/**
 * Proxy the split sitemap-index and per-section sitemaps so Google can
 * discover catalogues that exceed Google's 50k-URL single-file cap.
 *   /sitemap.xml          → backend /api/v1/sitemap-index.xml (legacy alias, served inline)
 *   /sitemap-index.xml    → backend /api/v1/sitemap-index.xml
 *   /sitemap-:section.xml → backend /api/v1/sitemap/:section.xml
 *                          (e.g. sitemap-doctors.xml, sitemap-doctors-2.xml)
 */
function proxySitemap(backendPath: string, res: express.Response): void {
  const backendUrl = process.env['BACKEND_URL'] || 'http://localhost:6000';
  
  let hostname = '127.0.0.1';
  let port = 6000;
  
  if (!backendUrl.includes('readapi.nectarplus.health')) {
    try {
      const parsedUrl = new URL(backendUrl);
      hostname = parsedUrl.hostname;
      port = parsedUrl.port ? Number(parsedUrl.port) : (parsedUrl.protocol === 'https:' ? 443 : 80);
    } catch (_) {}
  }

  const options: http.RequestOptions = {
    hostname,
    port,
    path: backendPath,
    method: 'GET',
    headers: {
      host: `${hostname}:${port}`
    }
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Robots-Tag', 'noindex');
    
    const lastModified = proxyRes.headers['last-modified'];
    if (lastModified) res.setHeader('Last-Modified', lastModified);
    const etag = proxyRes.headers['etag'];
    if (etag) res.setHeader('ETag', etag);

    res.writeHead(proxyRes.statusCode || 200);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', (err) => {
    console.error(`[Sitemap] Proxy error for ${backendPath}:`, err.message);
    if (!res.headersSent) {
      res.status(502).send('<!-- Sitemap temporarily unavailable -->');
    }
  });

  proxyReq.end();
}

/**
 * Legacy /sitemap.xml — serve the authoritative split sitemap-index
 * payload inline (HTTP 200) instead of 301-redirecting. Skipping the
 * extra round-trip means any historical `Sitemap:` references or
 * external citations get the real index in a single fetch. robots.txt
 * still advertises /sitemap-index.xml as the canonical entry point so
 * fresh crawls converge on the canonical URL.
 */
app.get('/sitemap.xml', (_req, res) => {
  void proxySitemap('/api/v1/sitemap-index.xml', res);
});

app.get('/sitemap-index.xml', (_req, res) => {
  void proxySitemap('/api/v1/sitemap-index.xml', res);
});

app.get(/^\/sitemap-([a-z0-9-]+)\.xml$/i, (req, res) => {
  const section = req.params[0];
  void proxySitemap(`/api/v1/sitemap/${encodeURIComponent(section)}.xml`, res);
});

/**
 * Short-cache /robots.txt so policy updates propagate within an hour
 * (overrides the 1y maxAge applied by express.static below). Crawlers
 * fetch this file frequently — we want them on the latest copy fast.
 */
app.get('/robots.txt', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  next();
});

/**
 * Health check endpoint — used by Nginx, PM2, and monitoring scripts.
 * Must respond with 200 before the SSR catch-all so it never hits Angular rendering.
 */
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'Nectar-Patient-Fe', ts: Date.now() });
});

/**
 * CORS and Proxy handlers for sitemap synchronization and cache clearing
 */
const sitemapCorsAllowedOrigins = [
  'https://readadminv2.nectarplus.health',
  'https://readadmin.nectarplus.health',
  'http://localhost:4300',
  'http://localhost:4200'
];

app.use(['/sync-sitemap', '/sync-sitemap-by-type', '/clear-cache'], (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (sitemapCorsAllowedOrigins.includes(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-api-key,x-admin-token,Accept,Origin,X-Requested-With');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

function proxySitemapApi(req: express.Request, res: express.Response, backendPath: string): void {
  const backendUrl = process.env['BACKEND_URL'] || 'http://localhost:6000';
  
  let hostname = '127.0.0.1';
  let port = 6000;
  
  if (!backendUrl.includes('readapi.nectarplus.health')) {
    try {
      const parsedUrl = new URL(backendUrl);
      hostname = parsedUrl.hostname;
      port = parsedUrl.port ? Number(parsedUrl.port) : (parsedUrl.protocol === 'https:' ? 443 : 80);
    } catch (_) {}
  }

  const headers: any = { ...req.headers };
  headers.host = `${hostname}:${port}`;

  const options: http.RequestOptions = {
    hostname,
    port,
    path: `${backendPath}${req.url.slice(req.path.length)}`,
    method: req.method,
    headers,
  };

  const proxyReq = http.request(options, (proxyRes) => {
    const corsHeaders = new Set([
      'access-control-allow-origin',
      'access-control-allow-credentials',
      'access-control-allow-headers',
      'access-control-allow-methods',
      'access-control-max-age'
    ]);

    const resHeaders: Record<string, string | string[]> = {};
    if (proxyRes.headers) {
      for (const [key, value] of Object.entries(proxyRes.headers)) {
        if (value !== undefined && !corsHeaders.has(key.toLowerCase())) {
          resHeaders[key] = value;
        }
      }
    }

    res.writeHead(proxyRes.statusCode || 200, resHeaders);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', (err) => {
    console.error(`[Sitemap API Proxy] Error for ${backendPath}:`, err.message);
    if (!res.headersSent) {
      res.status(502).json({ success: false, error: 'Backend API temporarily unavailable' });
    }
  });

  if (req.method === 'POST') {
    proxyReq.write('{}');
  }
  proxyReq.end();
}

app.get('/sync-sitemap', (req, res) => {
  void proxySitemapApi(req, res, '/sync-sitemap');
});

app.get('/sync-sitemap-by-type', (req, res) => {
  void proxySitemapApi(req, res, '/sync-sitemap-by-type');
});

app.post('/clear-cache', (req, res) => {
  // Clear the local SSR LRU page cache so next visit triggers fresh render
  ssrCache.clear();
  void proxySitemapApi(req, res, '/clear-cache');
});


/**
 * Hard 404 for any /api/* path that reaches the SSR layer. The Angular
 * SPA shell would otherwise be returned with HTTP 200, which Googlebot
 * could interpret as a soft-404. robots.txt already disallows /api/, but
 * this is defence-in-depth so a leaked link can never serve indexable HTML.
 */
app.use('/api', (_req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  res.status(404).type('text/plain').send('Not Found');
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Route-aware fallback title for CSR fallback pages.
 */
function getFallbackTitle(url: string): string {
  const path = url.split('?')[0].replace(/^\/+|\/+$/g, '');
  const segments = path.split('/');

  if (!path || path === '') return 'NectarPlus Health - Find Doctors, Hospitals & Clinics Near You';
  if (path === 'about-us' || path.startsWith('about-us/')) return 'About Us | NectarPlus Health';
  if (path === 'privacy-policy') return 'Privacy Policy | NectarPlus Health';
  if (path === 'terms-conditions') return 'Terms & Conditions | NectarPlus Health';
  if (path === 'contact-us') return 'Contact Us | NectarPlus Health';
  if (segments.includes('treatment')) return 'Treatment Options | NectarPlus Health';
  if (segments.includes('hospital') || segments.includes('hospitals')) return 'Hospital Details | NectarPlus Health';
  if (segments.includes('doctor') || segments.includes('doctors')) return 'Doctor Profile | NectarPlus Health';

  return 'NectarPlus Health - Find Doctors, Hospitals & Clinics Near You';
}

/**
 * Handle all other requests by rendering the Angular application.
 * Uses in-memory LRU cache to avoid forking for repeated pages.
 */
app.use('*', async (req, res, next) => {
  try {
    const fullUrl = `${req.protocol}://${req.headers.host}${req.originalUrl}`;

    // Check SSR cache first (skip cache for authenticated requests)
    const hasToken = req.headers.cookie?.includes('token=') || req.headers.authorization;
    if (!hasToken) {
      const cached = getCachedResponse(fullUrl);
      if (cached) {
        const { entry, stale } = cached;
        if (entry.headers) {
          for (const [key, value] of Object.entries(entry.headers)) {
            res.setHeader(key, value);
          }
        }
        res.setHeader('X-SSR-Cache', stale ? 'STALE' : 'HIT');
        if (entry.status === 404) {
          res.setHeader('Cache-Control', 'no-cache, no-store');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
        }
        res.status(entry.status);
        res.send(entry.html);

        // If stale, trigger background re-render for next visitor
        if (stale) {
          revalidateInBackground(fullUrl);
        }
        return;
      }
    }

    const headers: Record<string, string> = {};
    for (const [key, val] of Object.entries(req.headers)) {
      if (typeof val === 'string') headers[key] = val;
    }

    const result = await renderInWorker(fullUrl, headers);

    if (!result) {
      next();
      return;
    }

    // Set response headers from worker
    if (result.headers) {
      for (const [key, value] of Object.entries(result.headers)) {
        res.setHeader(key, value);
      }
    }

    // Detect 404 pages via meta tag set by Error404Component
    let statusCode = result.status;
    if (result.html && result.html.includes('name="prerender-status-code" content="404"')) {
      statusCode = 404;
    }

    // Cache headers for SSR HTML responses
    if (statusCode === 404) {
      res.setHeader('Cache-Control', 'no-cache, no-store');
    } else {
      // Public pages: 5min browser cache, 1hr CDN/proxy cache, serve stale during revalidation
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    }

    // Cache successful SSR responses for anonymous users
    if (!hasToken && statusCode < 500) {
      setCachedResponse(fullUrl, {
        html: result.html,
        status: statusCode,
        headers: result.headers || {},
        timestamp: Date.now(),
      });
    }

    res.setHeader('X-SSR-Cache', 'MISS');
    res.status(statusCode);
    res.send(result.html);
  } catch (err: any) {
    console.error(`[SSR] Error for ${req.originalUrl}:`, err.message);
    // CSR fallback with route-aware title
    const fallbackTitle = getFallbackTitle(req.originalUrl);
    const csrPath = resolve(browserDistFolder, 'index.csr.html');
    const htmlPath = resolve(browserDistFolder, 'index.html');
    try {
      let html = readFileSync(csrPath, 'utf-8');
      if (fallbackTitle) {
        html = html.replace(/<title>[^<]*<\/title>/, `<title>${fallbackTitle}</title>`);
      }
      res.send(html);
    } catch {
      try {
        let html = readFileSync(htmlPath, 'utf-8');
        if (fallbackTitle) {
          html = html.replace(/<title>[^<]*<\/title>/, `<title>${fallbackTitle}</title>`);
        }
        res.send(html);
      } catch {
        next();
      }
    }
  }
});

/**
 * Start the server if this module is the main entry point.
 */
if (isMainModule(import.meta.url) || process.env['PM2_HOME'] || process.env['pm_id']) {
  const port = process.env['PORT'] || 7800;
  app.listen(port, () => {
    warmCache(port);
  });
}

/**
 * Pre-render popular pages on startup so the first real user hits cache.
 * Renders sequentially to avoid overwhelming the machine.
 */
async function warmCache(port: string | number): Promise<void> {
  const pagesToWarm = [
    '/',
    '/delhi/treatment',
    '/delhi/doctors',
    '/delhi/hospitals',
    '/delhi/clinics',
    '/contact-us',
    '/about-us/about',
    '/privacy-policy',
    '/terms-conditions',
    '/medicines',
  ];

  const baseUrl = `http://localhost:${port}`;

  for (const path of pagesToWarm) {
    try {
      const url = `${baseUrl}${path}`;
      const start = Date.now();
      const result = await renderInWorker(url, { host: 'localhost' });
      if (result && result.status < 500) {
        let statusCode = result.status;
        if (result.html?.includes('name="prerender-status-code" content="404"')) {
          statusCode = 404;
        }
        setCachedResponse(url, {
          html: result.html,
          status: statusCode,
          headers: result.headers || {},
          timestamp: Date.now(),
        });
      }
    } catch (err: any) {
      console.warn(`[Cache] Failed to warm ${path}: ${err.message}`);
    }
  }
}

/**
 * Request handler used by the Angular CLI (dev-server and during build).
 */
export const reqHandler = createNodeRequestHandler(app);
