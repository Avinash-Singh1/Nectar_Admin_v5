import { Component, Inject, inject, NgZone, OnInit, PLATFORM_ID, Renderer2, AfterViewInit, OnDestroy, DOCUMENT, afterNextRender } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { TranslateService } from "@ngx-translate/core";
import {
  NavigationEnd,
  NavigationStart,
  Router,
  RouterModule
} from "@angular/router";
import { SeoService } from "./services/seo.service";
import { LocalStorageService } from "./services/storage.service";
import { CommonService } from "./services/common.service";
import { fromEvent, Subject, Subscription } from 'rxjs';
import { debounceTime, takeUntil } from 'rxjs/operators';
import { UrlNormalizerService } from "./services/url-normalizer.service";
import { environment } from "src/environments/environment";

@Component({
  selector: "app-root",
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
  standalone: true,
  imports: [RouterModule],
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  title = "nectar";

  isBrowser: boolean;
  deviceSize: number;
  resizeSubscription: Subscription;
  showScrollTop = false;
  private googleMapsScriptLoaded: boolean = false;
  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private seoService: SeoService,
    private renderer: Renderer2,
    private translate: TranslateService,
    private localStorage: LocalStorageService,
    private commonService: CommonService,
    private urlNormalizerService: UrlNormalizerService,
    private ngZone: NgZone,
    @Inject(DOCUMENT) private _document: any){
     this.isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
     translate.use("en");

     // Set up scroll-to-top button AFTER hydration completes
     afterNextRender(() => {
       // Disable browser's native scroll restoration so Angular's
       // scrollPositionRestoration: 'top' has full control
       if ('scrollRestoration' in history) {
         history.scrollRestoration = 'manual';
       }

       // Check initial scroll position immediately
       this.showScrollTop = window.scrollY > 300;

       // Listen for scroll events (outside zone for performance)
       this.ngZone.runOutsideAngular(() => {
         fromEvent(window, 'scroll')
           .pipe(debounceTime(100), takeUntil(this.destroy$))
           .subscribe(() => {
             const show = window.scrollY > 300;
             if (show !== this.showScrollTop) {
               this.ngZone.run(() => {
                 this.showScrollTop = show;
               });
             }
           });
       });
     });
  }

  ngOnInit(): void {
    this.setInitialDeviceSize();

    // Eagerly set canonical + robots BEFORE subscribing, so the first SSR
    // HTML serialization always contains a `<link rel="canonical">` even if
    // the initial NavigationEnd has not yet fired by the time the renderer
    // snapshots the DOM. Subsequent route changes are handled by the
    // subscription below.
    this.seoService.setCanonicalUrl();
    this.seoService.indexAndFollowRobot();
    // Sitewide Organization JSON-LD: emit on initial render so every
    // public URL (not just `/`) ships the entity Google needs for
    // Knowledge Panel / sitelinks consolidation. Re-emitted after each
    // NavigationEnd because NavigationStart wipes all JSON-LD between
    // routes. Idempotent vs. the home page's richer Organization block
    // (same `schema-organization` id — setJsonLd replaces by id).
    this.emitOrganizationSchema();

    // Universal: update canonical + reset robots on every navigation (SSR + browser)
    this.router.events
      .pipe(takeUntil(this.destroy$))
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          // Purge JSON-LD from the previous page so per-component schema
          // emissions on the next page don't pile up across SPA navigations.
          // Each downstream component re-emits its own schema in ngOnInit
          // after activation, so this is safe.
          this.seoService.removeAllJsonLd();
        }
        if (event instanceof NavigationEnd) {
          this.seoService.setCanonicalUrl();
          this.seoService.indexAndFollowRobot();
          // Re-emit the sitewide Organization entity after the JSON-LD
          // purge above. Home's richer copy (also `schema-organization`)
          // will overwrite this slim version on `/`.
          this.emitOrganizationSchema();
          // Ensure page scrolls to top on every navigation (reinforces scrollPositionRestoration)
          if (this.isBrowser) {
            window.scrollTo(0, 0);
          }
        }
      });

    if (this.isBrowser) {
      // Subscribe to window resize outside Angular zone
      this.ngZone.runOutsideAngular(() => {
        this.resizeSubscription = fromEvent(window, 'resize')
          .pipe(debounceTime(300))
          .subscribe(() => {
            this.ngZone.run(() => this.updateDeviceSize());
          });
      });
    }


  }

  scrollToTop(): void {
    if (this.isBrowser) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      // Fallback: force scroll if smooth doesn't work
      setTimeout(() => {
        if (window.scrollY > 0) {
          window.scrollTo(0, 0);
        }
      }, 600);
    }
  }

  ngAfterViewInit() {
    if (!this.isBrowser) return;
    if (!this.googleMapsScriptLoaded) {
      // Defer Google Maps until first user interaction to improve LCP/TBT
      const loadMapsOnce = () => {
        this.loadGoogleMapsScript();
        ['click', 'touchstart', 'scroll', 'keydown'].forEach(evt =>
          window.removeEventListener(evt, loadMapsOnce, { capture: true })
        );
      };
      ['click', 'touchstart', 'scroll', 'keydown'].forEach(evt =>
        window.addEventListener(evt, loadMapsOnce, { capture: true, once: true, passive: true } as AddEventListenerOptions)
      );
    }
  }

  /**
   * Sitewide Organization JSON-LD with stable `@id`. The home page
   * publishes a richer Organization block under the same id
   * (`schema-organization`); SeoService.setJsonLd replaces by id, so
   * the richer one wins on `/` while every other route ships at least
   * this slim, consistent entity reference.
   */
  private emitOrganizationSchema(): void {
    const orgUrl = 'https://nectarplus.health';
    const orgSchema = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${orgUrl}/#organization`,
      name: 'Nectar Plus Health',
      legalName: 'Nectar Plus Health',
      url: `${orgUrl}/`,
      logo: 'https://d2vcw1dhwod4x6.cloudfront.net/aa697f30-31bb-11ee-a0c0-ad1b782616cb-Nectar%20Logo.png',
      sameAs: [
        'https://www.facebook.com/nectarplushealth',
        'https://twitter.com/nectarhealth_IN',
        'https://www.instagram.com/nectarplushealth/',
        'https://www.youtube.com/@nectarplushealth',
        'https://www.linkedin.com/company/nectar-plus-health/about/',
      ],
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: '+91-88102-32143',
        contactType: 'customer service',
        availableLanguage: ['English', 'Hindi'],
        areaServed: 'IN',
      },
    };
    this.seoService.setJsonLd(this.renderer, orgSchema, 'schema-organization');
  }

  private setInitialDeviceSize(): void {
    if (!this.isBrowser) return;
    const cachedDeviceSize = this.localStorage.getItem('device');
    const width = this.commonService.gettingWinowWidth();

    if (!cachedDeviceSize) {
      this.localStorage.setItem('device', width);
    }

    this.deviceSize = width;
  }

  private updateDeviceSize(): void {
    const width = this.commonService.gettingWinowWidth();
    this.deviceSize = width;
    this.localStorage.setItem('device', this.deviceSize);
  }



  // Load Google Maps script only if not already loaded
  loadGoogleMapsScript() {
    if (!this.isBrowser) return;
    if (this.googleMapsScriptLoaded) return;
    if (window['google']?.maps) {
      this.googleMapsScriptLoaded = true;
      return;
    }
    const script = this.renderer.createElement('script');
    this.renderer.setAttribute(script, 'src',
      `https://maps.googleapis.com/maps/api/js?key=${environment.GOOGLE_API_KEY}&libraries=places&loading=async`);
    this.renderer.setAttribute(script, 'async', 'true');
    this.renderer.setAttribute(script, 'defer', 'true');
    script.onload = () => {
      this.googleMapsScriptLoaded = true;
    };
    this.renderer.appendChild(this._document.body, script);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    if (this.resizeSubscription) {
      this.resizeSubscription.unsubscribe();
    }

    if (this.isBrowser) {
      this.localStorage.removeItem("device");
    }
  }
}
