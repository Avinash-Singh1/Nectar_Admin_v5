
import { Inject, Injectable, Renderer2, DOCUMENT } from "@angular/core";
import { Meta } from "@angular/platform-browser";
import { Router } from "@angular/router";
import { normalizeCity, isKnownCitySegment } from "../shared/utils/city-normalizer";

@Injectable({
  providedIn: "root",
})
export class SeoService {
  constructor(
    private meta: Meta,
    @Inject(DOCUMENT) private _document: Document,
    private router: Router
  ) {}

  updateTags(data: any) {
    // Auto-inject og:site_name if not already present
    const hasSiteName = data.some((el: any) => el.property === 'og:site_name');
    if (!hasSiteName) {
      data.push({ property: 'og:site_name', content: 'NectarPlus Health' });
    }
    // Auto-inject og:image dimensions when og:image is set without
    // companion size meta. Social-card scrapers (Facebook, LinkedIn, X)
    // use these to render rich previews; missing them downgrades to a
    // small thumbnail. Defaults match the OG-image asset shipped in
    // index.html (1200x630 — the standard recommended OG card ratio).
    const hasOgImage = data.some((el: any) => el.property === 'og:image');
    const hasOgImageWidth = data.some((el: any) => el.property === 'og:image:width');
    const hasOgImageHeight = data.some((el: any) => el.property === 'og:image:height');
    if (hasOgImage && !hasOgImageWidth) {
      data.push({ property: 'og:image:width', content: '1200' });
    }
    if (hasOgImage && !hasOgImageHeight) {
      data.push({ property: 'og:image:height', content: '630' });
    }
    data.forEach((element: any) => {
      this.meta.updateTag(element);
    });
  }

  setCanonicalUrl(explicitUrl?: string) {
    let url: string;
    if (explicitUrl) {
      url = this.normalizeCanonical(explicitUrl);
    } else {
      let currentUrl = this.router.url.split('#')[0].split('?')[0];

      // Normalize city segment to canonical slug — but only when the first
      // segment is actually a known city alias. Skipping this guard would
      // mis-process non-city roots like "/medicines" or "/about-us".
      const segments = currentUrl.split('/').filter(Boolean);
      if (segments.length > 0 && isKnownCitySegment(segments[0])) {
        const potentialCity = segments[0];
        const canonical = normalizeCity(potentialCity);
        if (canonical && canonical !== potentialCity) {
          segments[0] = canonical;
          currentUrl = '/' + segments.join('/');
        }
      }

      url = this.normalizeCanonical('https://nectarplus.health' + currentUrl);
    }

    const head = this._document.head || this._document.getElementsByTagName("head")[0];

    let element: HTMLLinkElement =
      this._document.querySelector(`link[rel='canonical']`) || null;

    if (element == null) {
      element = this._document.createElement("link") as HTMLLinkElement;
      head.appendChild(element);
    }

    element.setAttribute("rel", "canonical");
    element.setAttribute("href", url);

    // Keep og:url in sync with the canonical so social shares match search.
    this.meta.updateTag({ property: 'og:url', content: url });

    // Site-wide hreflang: India-only English audience. Self-referencing
    // en-IN + x-default tells search engines no other locale variants exist
    // and helps geo-targeting in IN search results.
    this.setHreflangAlternates(url);
  }

  /**
   * Return the canonical URL currently committed to the DOM
   * (`<link rel="canonical">` href). Used by per-page components when
   * populating `og:url` / `twitter:url` so they always match the canonical
   * regardless of SSR origin (avoids the localhost:4000 leak).
   *
   * Falls back to a freshly normalized URL derived from the current router
   * path if the canonical link tag has not been written yet.
   */
  getCurrentCanonicalUrl(): string {
    const fromDom = this._document
      .querySelector("link[rel='canonical']")
      ?.getAttribute('href');
    if (fromDom) return fromDom;
    const currentUrl = this.router.url.split('#')[0].split('?')[0];
    return this.normalizeCanonical('https://nectarplus.health' + currentUrl);
  }

  /**
   * Replace any existing hreflang alternates with self-referencing en-IN +
   * x-default tags pointing to the current canonical URL. Idempotent on
   * repeated calls (used on every navigation).
   */
  private setHreflangAlternates(canonicalUrl: string): void {
    const head = this._document.head || this._document.getElementsByTagName("head")[0];
    // Remove any prior hreflang alternates so we don't duplicate across navigations.
    this._document
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((el) => el.parentNode && el.parentNode.removeChild(el));

    const enIn = this._document.createElement('link') as HTMLLinkElement;
    enIn.setAttribute('rel', 'alternate');
    enIn.setAttribute('hreflang', 'en-IN');
    enIn.setAttribute('href', canonicalUrl);
    head.appendChild(enIn);

    const xDefault = this._document.createElement('link') as HTMLLinkElement;
    xDefault.setAttribute('rel', 'alternate');
    xDefault.setAttribute('hreflang', 'x-default');
    xDefault.setAttribute('href', canonicalUrl);
    head.appendChild(xDefault);
  }

  /**
   * Apply consistent canonical formatting:
   *   - lowercase host + path (URLs are case-sensitive in many crawlers)
   *   - strip URL fragments
   *   - strip query strings (filters/sorts produce duplicate URLs; the
   *     base page is always the canonical version)
   *   - remove trailing slash (except for the root)
   * Falls back to the original input if URL parsing fails.
   */
  private normalizeCanonical(input: string): string {
    try {
      const u = new URL(input);
      u.hash = '';
      u.search = '';
      u.hostname = u.hostname.toLowerCase();
      u.pathname = u.pathname.toLowerCase().replace(/\/+$/, '') || '/';
      return u.toString().replace(/\/$/, u.pathname === '/' ? '/' : '');
    } catch {
      return input;
    }
  }

  noIndexRobot() {
    this.meta.updateTag({ name: "robots", content: "noindex, nofollow" });
  }

  /**
   * Signal to the SSR Express layer (server.ts) that this rendered page
   * should be served with HTTP 404 instead of HTTP 200. Use for empty /
   * not-found content pages whose URL is non-canonical (e.g. typo-locality
   * doctor listings) so Googlebot does not see a soft-404.
   */
  setNotFoundStatus() {
    this.meta.updateTag({ name: "prerender-status-code", content: "404" });
  }

  indexAndFollowRobot() {
    // Mirror the rich directives declared in index.html so SPA navigations
    // don't downgrade them to the bare `index, follow`.
    this.meta.updateTag({
      name: "robots",
      content:
        "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    });
  }

  /**
   * Sets JSON-LD structured data in <head>.
   * Works on both initial render and browser platforms.
   * Appends a new script tag (does NOT remove existing schemas).
   * Use a unique schemaId to update a specific schema without removing others.
   */
  setJsonLd(renderer: Renderer2, data: any, schemaId?: string): void {
    const id = schemaId || 'schema-' + (data['@type'] || 'default').toLowerCase();

    // Remove only the script with this specific id (not all JSON-LD scripts)
    const existing = this._document.querySelector(`script[id="${id}"]`);
    if (existing) {
      existing.remove();
    }

    // Page-level BreadcrumbList wins over the generic one emitted by the
    // shared <nectar-breadcrumb> component. Whenever a page emits its own
    // (id `schema-breadcrumblist-page`), strip the nav-derived breadcrumb
    // so crawlers only ever see one BreadcrumbList per URL — regardless of
    // which observable resolved first.
    if (id === 'schema-breadcrumblist-page') {
      const nav = this._document.querySelector('script[id="schema-breadcrumblist-nav"]');
      if (nav) nav.remove();
    }

    const script = renderer.createElement('script');
    renderer.setAttribute(script, 'id', id);
    renderer.setAttribute(script, 'type', 'application/ld+json');

    const jsonText = renderer.createText(JSON.stringify(data));
    renderer.appendChild(script, jsonText);

    const head = this._document.head || this._document.getElementsByTagName('head')[0];
    renderer.appendChild(head, script);
  }

  /**
   * True when a page-level rich BreadcrumbList JSON-LD has already been
   * emitted for the current navigation. Lets the shared breadcrumb
   * component skip its generic nav-derived emission.
   */
  hasPageBreadcrumb(): boolean {
    return !!this._document.querySelector('script[id="schema-breadcrumblist-page"]');
  }

  /**
   * Removes all JSON-LD scripts (use only when navigating away from a page).
   */
  removeAllJsonLd() {
    const scriptElements = this._document.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    scriptElements.forEach((script) => {
      script.remove();
    });
  }

  appendScript(content: string, renderer: Renderer2) {
    const script = renderer.createElement("script");
    script.type = "text/javascript";

    const scriptCode = this._document.createTextNode(content);
    renderer.appendChild(script, scriptCode);

    renderer.appendChild(this._document.head, script);
  }
}
