import {
  Component, Input, OnInit, OnChanges, OnDestroy, SimpleChanges,
  ChangeDetectorRef, inject, PLATFORM_ID, ChangeDetectionStrategy
} from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Subject, takeUntil } from "rxjs";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import {
  cityHospitals,
  hospitalsInCitySegment,
  cityDoctors,
  cityClinics,
  citySlug,
} from "src/app/shared/utils/link-builder";

@Component({
  standalone: false,
  selector: "nectar-hospital-seo-links",
  templateUrl: "./hospital-seo-links.component.html",
  styleUrls: ["./hospital-seo-links.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HospitalSeoLinksComponent implements OnInit, OnChanges, OnDestroy {
  @Input() city = "";
  @Input() locality = "";

  topLocalities: string[] = [];
  topCities: string[] = [];
  topSpecializations: { slug: string; hospitalType: string }[] = [];

  // Mobile accordion state
  openAccordion: string | null = null;

  isDesktop = false;
  isMobile = false;

  private destroy$ = new Subject<void>();
  private loaded = false;
  private boundOnResize: (() => void) | null = null;
  private resizeTimer: any;
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.updateScreenType();
    if (this.isBrowser) {
      this.boundOnResize = this.onResize.bind(this);
      window.addEventListener("resize", this.boundOnResize, { passive: true });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["city"]?.currentValue) {
      this.city = this.capitalizeFirst(changes["city"].currentValue);
      this.loaded = false;
    }
    if (changes["locality"]?.currentValue) {
      this.locality = this.capitalizeFirst(changes["locality"].currentValue);
    }
    if (!this.loaded && this.city) {
      this.loadLinks();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.isBrowser && this.boundOnResize) {
      window.removeEventListener("resize", this.boundOnResize);
    }
  }

  private loadLinks(): void {
    this.loaded = true;
    this.http
      .post<any>(API_ENDPOINTS.patient.hospitalSeoLinks, { city: this.city })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const data = res?.data || {};
          this.topLocalities = data.topLocalities || [];
          this.topCities = data.topCities || [];
          this.topSpecializations = data.topSpecializations || [];
          this.cdr.markForCheck();
        },
        error: () => {
          // Silently fail — SEO links are non-critical
        },
      });
  }

  private updateScreenType(): void {
    const w = this.isBrowser ? window.innerWidth : 375;
    this.isDesktop = w >= 768;
    this.isMobile = !this.isDesktop;
    this.cdr.markForCheck();
  }

  private onResize(): void {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => this.updateScreenType(), 150);
  }

  // --- Link builders ---
  // All routes are produced by the shared link-builder so every
  // component renders the same canonical URL for the same input.

  getLocalityLink(loc: string): any[] {
    return hospitalsInCitySegment(this.city, loc).segments;
  }

  getCityHospitalsLink(cityName: string): any[] {
    return cityHospitals(cityName).segments;
  }

  getSpecLink(slug: string): any[] {
    // `slug` here is already a canonical slug from the API.
    return hospitalsInCitySegment(this.city, slug).segments;
  }

  getCityDoctorsLink(): any[] {
    return cityDoctors(this.city).segments;
  }

  getCityClinicsLink(): any[] {
    return cityClinics(this.city).segments;
  }

  // --- Helpers ---

  toggleAccordion(id: string): void {
    this.openAccordion = this.openAccordion === id ? null : id;
  }

  scrollToTop(): void {
    if (this.isBrowser) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }

  /**
   * Public so existing template bindings (if any) keep working.
   * Delegates to the shared `citySlug` helper for canonical city slugs.
   */
  formatSlug(name: string): string {
    return citySlug(name);
  }

  capitalizeFirst(text: string): string {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}
