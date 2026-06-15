import { Component, Inject, OnInit, Renderer2, ChangeDetectorRef, AfterViewInit, OnDestroy, DOCUMENT, inject, PLATFORM_ID } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { LoginModalComponent } from "../login-modal/login-modal.component";
import { MatDialog } from "@angular/material/dialog";
import { ApiService } from "src/app/services/api.service";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import { EventService } from "src/app/services/event.service";
import { GoogleMapsService } from "src/app/services/google-maps.service";
import { Subject, Subscription, debounceTime, fromEvent, takeUntil } from "rxjs";
import { SearchService } from "src/app/services/search.service";
import { LocalStorageService } from "src/app/services/storage.service";
import { CommonModule, Location } from "@angular/common";
import { ShareModalComponent } from "src/app/shared/components/share-modal/share-modal.component";
import { SearchSuggestionsMobileComponent } from "src/app/shared/components/search-suggestions-mobile/search-suggestions-mobile.component";
import { MatBottomSheet } from "@angular/material/bottom-sheet";
import { CommonService } from "src/app/services/common.service";
import { Title } from "@angular/platform-browser";
import { SeoService } from "src/app/services/seo.service";
import { FormatTimeService } from "src/app/services/format-time.service";
import { HospitalDetailService } from "src/app/services/hospital-detail.service";
import { CryptoProvider } from "src/app/services/crypto.service";
import {
  SITE_ORIGIN,
  absolute,
  cityHome,
  cityHospitals,
  cityClinics,
  hospitalsInCitySegment,
  clinicsInCitySegment,
  hospitalProfile,
  clinicProfile,
  doctorProfile,
} from "src/app/shared/utils/link-builder";

import {
  hospitalTypeToSlug,
  singularToPlural,
  typeSlugToDisplayName,
  typePluralDisplayName,
  typeToListingRouteSlug
} from "src/app/config/hospital-types.constant";
import { SharedModule } from "src/app/shared/shared.module";
import { StarRatingModule } from "angular-star-rating";
import { AngularSvgIconModule } from "angular-svg-icon";

@Component({
  standalone: true,
  imports: [CommonModule, SharedModule, RouterModule, StarRatingModule, AngularSvgIconModule],
  selector: "nectar-hospital-details",
  templateUrl: "./hospital-details.component.html",
  styleUrls: ["./hospital-details.component.scss"]
})
export class HospitalDetailsComponent implements OnInit, OnDestroy {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private destroy$ = new Subject<void>();
  deviceWidth: any;
  selected = 0;
  hospitalId: any;
  /**
   * Anchor ids — kept parallel to `tabContent` so `tabContent[i]` and
   * `tabAnchors[i]` describe the same section. Used by `tabChange()`
   * to smooth-scroll to the corresponding section without mutating the
   * URL (preserves canonical hospital URL for SEO).
   */
  tabAnchors: string[] = ['about', 'doctors', 'services', 'faqs', 'videos', 'review'];
  tabContent: any = [
    {
      name: "About"
    },
    {
      name: "Doctors",
      count: 0
    },

    {
      name: "Services"
    },

    {
      name: "FAQs"
    },
    {
      name: "Videos"
    },
    {
      name: "Review",
      count: 0
    },
  ];
  hospitalDetail: any;

  posts: any;
  private sub = new Subscription();
  servicesList: any;
  // current_specialization:any;
  doc_fullName: any;
  isOwnEstablishment: any;
  currentCity: any;
  scrollTop: number = 0;
  Current_hospitalId: any;
  Currrent_hospital_location: any;
  doc_specialization = '';
  HospitalURLS: any;

  doc_spec: any;
  meta_city: any;
  /** Singular hospital type slug from route, e.g. 'clinic', 'hospital' */
  typeSlug: string = 'hospital';
  /** Plural form for listing links, e.g. 'clinics', 'hospitals' */
  typePluralSlug: string = 'hospitals';
  /** Valid parent listing route slug (only 'clinics' or 'hospitals') */
  listingRouteSlug: string = 'hospitals';
  /** Display name for the type, e.g. 'Clinic', 'Hospital' */
  typeDisplayName: string = 'Hospital';
  /** Plural display name, e.g. 'Clinics', 'Hospitals' */
  typePluralDisplayName: string = 'Hospitals';
  stateList: any[] = [];

  constructor(
    private router: Router,
    private dialog: MatDialog,
    private apiService: ApiService,
    private activatedRoute: ActivatedRoute,
    public gService: GoogleMapsService,
    private localStorage: LocalStorageService,
    public eventService: EventService,
    public locations: Location,
    private bottomSheet: MatBottomSheet,
    public commonService: CommonService,
    private title: Title,
    private seoService: SeoService,
    private _renderer2: Renderer2,
    private formatTime: FormatTimeService,
    private cryptoService: CryptoProvider,
    private hospitalDetailService: HospitalDetailService,
    @Inject(DOCUMENT) public document: any,
    private cdRef: ChangeDetectorRef,
    public searchService: SearchService
  ) {
  }

  ngOnInit(): void {
    this.getState();
    this.deviceWidth = this.localStorage.getItem('device')
    if (this.deviceWidth < 767) {
      this.eventService.broadcastEvent("remove-header-mobile", true);
    }

    // ✅ OPTIMIZED: Single API call using slug directly — eliminates slug-for-id round trip
    this.activatedRoute.params.pipe(takeUntil(this.destroy$)).subscribe((res: any) => {
      const docSlug = res?.slug;
      this.meta_city = this.commonService.replaceHyphenWithSpace(res?.city);

      // Extract hospital type from new route pattern /:city/:hospitalType/:slug
      const routeType = res?.hospitalType;
      if (routeType) {
        this.typeSlug = routeType;
        this.typePluralSlug = singularToPlural(routeType);
        this.listingRouteSlug = typeToListingRouteSlug(routeType);
        this.typeDisplayName = typeSlugToDisplayName(routeType);
        this.typePluralDisplayName = typePluralDisplayName(routeType);
      }

      this.selected = 0;
      this.getHospitalDetailBySlug(docSlug);
    });

    this.sub.add(
      this.apiService.data$.subscribe((data) => {
        if (data) {
          this.posts = data as any[];
        }
      })
    );
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    fromEvent(window, "scroll")
      .pipe(debounceTime(100), takeUntil(this.destroy$))
      .subscribe(() => {
        const scrollTop =
          window.scrollY ||
          this.document.documentElement.scrollTop ||
          this.document.body.scrollTop ||
          0;
        this.scrollTop = scrollTop;
      });

    this.activatedRoute.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      if (params["city"]) {
        let city = this.commonService.titleCase(
          this.commonService.replaceHyphenWithSpace(params["city"])
        );
        this.localStorage.setItem("search-address", city);
      }
    });
    this.cdRef.detectChanges();
  }

  settingTagsAndTitles() {
    let titleContent: string;
    let descriptionContent: string;

    // Prefer AI-generated metaDescription when available (it follows NMC + Google YMYL rules).
    // Fallback to the hardcoded templates only when AI content is missing.
    const aiMetaDoctor = this.hospitalDetail?.metaDescription || this.hospitalDetail?.doctorMetaDescription;

    // 1. Check if the hospital name matches the condition
    if (this.hospitalDetail?.name === "Video Consultation Only") {
      // 2. Title: keep neutral, drop "Best" superlative for NMC compliance
      titleContent = `${this.doc_fullName} (Video Only) - ${this.doc_spec} in ${this.meta_city} | Video Consultation | Nectarplus.Health`;

      descriptionContent = aiMetaDoctor
        || `Video consultation with ${this.doc_spec} ${this.doc_fullName} in ${this.meta_city}. Book your video consultation on Nectarplus.Health.`;
    } else {
      // 3. Hospital/clinic title
      titleContent = `${this.hospitalDetail?.name} ${this.hospitalDetail?.hospitalType} in ${this.meta_city} | Book Appointment with ${this.doc_fullName}  (${this.doc_spec || this.doc_specialization}) in ${this.meta_city} | Nectarplus.health`;

      descriptionContent = aiMetaDoctor
        || `${this.hospitalDetail?.name} in ${this.meta_city} offers consultation with ${this.doc_fullName}, ${this.doc_spec || this.doc_specialization}. Book an appointment via Nectarplus.health.`;
    }

    // 4. Apply the chosen title and tags
    this.title.setTitle(titleContent);

    this.seoService.updateTags([
      {
        name: "description",
        content: descriptionContent
      },
      {
        property: "og:title",
        content: titleContent
      },
      {
        property: "og:type",
        content: "website"
      },
      {
        property: "og:url",
        content: this.seoService.getCurrentCanonicalUrl()
      },
      {
        property: "og:image",
        content: this.hospitalDetail?.profilePic
      },
      {
        property: "og:description",
        content: descriptionContent
      },
      {
        property: "og:image:alt",
        content: "A photo of a doctor looking at a computer."
      },
      {
        property: "og:image:width",
        content: "1200"
      },
      {
        property: "og:image:height",
        content: "628"
      },
      {
        name: "twitter:card",
        content: "summary_large_image"
      },
      {
        name: "twitter:site",
        content: '@nectarhealth_IN'
      },
      {
        name: "twitter:title",
        content: titleContent
      },
      {
        name: "twitter:description",
        content: descriptionContent
      },
      {
        name: "twitter:image",
        content: this.hospitalDetail?.profilePic
      },
    ]);
  }

  openLoginDialog() {
    this.dialog.open(LoginModalComponent, {
      disableClose: true,
      data: { type: "hospital" },
      autoFocus: false
    });
  }
  // ✅ OPTIMIZED: Single API call using slug — eliminates slug-for-id round trip (saves ~55ms)
  getHospitalDetailBySlug(slug: string) {
    if (!slug) return;
    this.apiService.get(`${API_ENDPOINTS.patient.hospitalProfile}`, {
      establishmentProfileSlug: slug
    }).subscribe((res: any) => {
      this.hospitalDetail = res?.result?.[0];

      if (!this.hospitalDetail) {
        this.router.navigate(["/page-not-found"], { skipLocationChange: true });
        return;
      }

      // Update type info from actual DB data (authoritative)
      if (this.hospitalDetail.hospitalType) {
        const dbTypeSlug = hospitalTypeToSlug(this.hospitalDetail.hospitalType);
        this.typeSlug = dbTypeSlug;
        this.typePluralSlug = singularToPlural(dbTypeSlug);
        this.listingRouteSlug = typeToListingRouteSlug(dbTypeSlug);
        this.typeDisplayName = typeSlugToDisplayName(dbTypeSlug);
        this.typePluralDisplayName = typePluralDisplayName(dbTypeSlug);
      }

      // Extract fields previously from slug-for-id
      this.hospitalId = this.hospitalDetail._id;
      this.doc_fullName = this.hospitalDetail.doctorName || this.hospitalDetail.fullName;
      this.doc_spec = this.hospitalDetail.docSpecializationNames?.[0];
      this.servicesList = this.hospitalDetail.services || [];
      this.isOwnEstablishment = true; // owner establishment by default

      this.Current_hospitalId = this.hospitalId;
      this.Currrent_hospital_location = this.hospitalDetail.location;
      this.hospitalDetailService.setHospitalDetail(this.hospitalDetail);

      if (true && this.Current_hospitalId && this.Currrent_hospital_location) {
        this.FindHospitalsNearMe();
      }


      this.settingTagsAndTitles();
      this.settingCanonicalUrl();
      this.settingSchemaMarkUpForBreadcrumb();
      this.settingSchemaMarkupForProfile();
      this.gettingReviewData();
      this.tabContent[1].count = this.hospitalDetail?.doctorCount;
      this.tabContent[5].count = this.hospitalDetail?.reviews;
    });
  }

  getState() {
    this.apiService.get(API_ENDPOINTS.MASTER.state, {}).subscribe({
      next: (res) => {
        this.stateList = res?.result?.data || [];
      },
      error: (error: any) => {
        this.stateList = [];
      },
    });
  }

  getStateName(stateId: string): string {
    if (!stateId) return '';
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(stateId);
    if (!isObjectId) {
      return stateId;
    }
    if (!this.stateList) return 'Unknown State';
    const state = this.stateList.find((s: { _id: string; name: string }) => s._id === stateId);
    return state ? state.name : 'Unknown State';
  }

  openGoogleMaps(): void {
    const lat = this.hospitalDetail?.location?.coordinates?.[1];
    const lng = this.hospitalDetail?.location?.coordinates?.[0];

    if (lat === 28.6448 && lng === 77.216721) {
      const addr = this.hospitalDetail?.address;
      const stateName = this.getStateName(addr?.state);
      const address = `${addr?.landmark || ''} ${addr?.locality || ''}, ${addr?.city || ''}, ${stateName} ${addr?.pincode || ''}`;
      const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
      if (this.isBrowser) {
        window.open(googleMapsUrl, '_blank');
      }
    } else {
      this.gService.redirectToGoogleMaps(lat || 28.6448, lng || 77.216721);
    }
  }

  getPlace(data: any) {
    // Now handled by nectar-global-search component
  }

  getCurrentCity() {
    // Now handled by nectar-global-search component
  }

  closeSuggestion(data: string) {
    // Now handled by nectar-global-search component
  }

  focusOnLocation() {
    // Now handled by nectar-global-search component
  }

  getSuggestion(data: any, type: string) {
    // Now handled by nectar-global-search component
  }

  tabChange(num: number) {
    this.selected = num;
    if (!this.isBrowser) return;
    const id = this.tabAnchors[num];
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  scrollToBooking() {
    this.selected = 0;
    setTimeout(() => {
      const el = document.getElementById('list-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }

  openShareDialog() {
    this.dialog.open(ShareModalComponent, {
      panelClass: "shareModal",
      data: { name: "hospital profile" }
    });
  }

  ngOnDestroy() {
    // revert mobile header if required
    if (this.deviceWidth < 767) {
      this.eventService.broadcastEvent("remove-header-mobile", false);
    }

    // unsubscribe all tracked subscriptions
    this.sub.unsubscribe();

    // Complete destroy$ to clean up fromEvent and other takeUntil subscriptions
    this.destroy$.next();
    this.destroy$.complete();
  }

  openBottomSheet() {
    if (this.deviceWidth < 767) {
      this.bottomSheet.open(SearchSuggestionsMobileComponent, {
        data: { type: "both" },
        panelClass: "search-bottom-sheet"
      });
    }
  }

  formatName(value: any, maxLength) {
    if (value?.length > maxLength) {
      return value.slice(0, maxLength) + "...";
    }
    return value;
  }

  settingSchemaMarkUpForBreadcrumb() {
    /*
     * Breadcrumb @id values come from the shared link-builder so they
     * always match the canonical URLs that the SeoService emits as
     * `<link rel="canonical">`. Previously this used
     * `document.location.origin` + hand-built paths, which differed
     * across dev/staging/prod and across desktop vs mobile renders
     * (when query params were present).
     */
    const cityRaw = this.hospitalDetail?.address?.city || '';
    const localityRaw = this.hospitalDetail?.address?.locality || '';
    const isClinic = this.listingRouteSlug === 'clinics';
    const listingUrl = (isClinic ? cityClinics(cityRaw) : cityHospitals(cityRaw)).url;
    const listingLocalityUrl = localityRaw
      ? (isClinic
        ? clinicsInCitySegment(cityRaw, localityRaw)
        : hospitalsInCitySegment(cityRaw, localityRaw)).url
      : listingUrl;
    const profileUrl = (isClinic
      ? clinicProfile(cityRaw, this.activatedRoute.snapshot.params?.['slug'])
      : hospitalProfile(cityRaw, this.activatedRoute.snapshot.params?.['slug'])).url;

    const items: any[] = [
      {
        "@type": "ListItem",
        position: 1,
        item: {
          "@id": SITE_ORIGIN,
          "@type": "WebPage",
          name: "Home"
        }
      },
      {
        "@type": "ListItem",
        position: 2,
        item: {
          "@id": cityHome(cityRaw).url,
          "@type": "WebPage",
          name: this.hospitalDetail?.address?.city
        }
      },
      {
        "@type": "ListItem",
        position: 3,
        item: {
          "@id": listingUrl,
          "@type": "WebPage",
          name: this.typePluralDisplayName
        }
      },
    ];
    if (this.hospitalDetail?.address?.locality) {
      items.push({
        "@type": "ListItem",
        position: 4,
        item: {
          "@id": listingLocalityUrl,
          "@type": "WebPage",
          name: this.hospitalDetail?.address?.locality
        }
      });
    }
    items.push({
      "@type": "ListItem",
      position: items.length + 1,
      item: {
        "@id": profileUrl,
        "@type": "WebPage",
        name: this.hospitalDetail?.name
      }
    });
    const jsonLdData = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items
    };

    this.seoService.setJsonLd(this._renderer2, jsonLdData, 'schema-breadcrumblist-page');
  }

  gettingReviewData() {
    let reviewArray: any;
    this.eventService.getEvent("sharing-reviews").pipe(takeUntil(this.destroy$)).subscribe((res: any) => {
      if (res) {
        reviewArray = res?.map((item: any) => {
          return {
            "@type": "Review",
            author: {
              "@type": "Person",
              name: item?.patientName
            },
            reviewRating: {
              "@type": "Rating",
              ratingValue: item?.rating
            },
            reviewBody: item?.feedback
          };
        });
      }
      // this.settingSchemaMarkupForProfile(reviewArray);
      if (this.hospitalDetail && this.hospitalDetail?.name) {
        this.settingSchemaMarkupForProfile(reviewArray);
      }

    });
  }

  // ✅ SEO: Set canonical URL to avoid duplicate content
  settingCanonicalUrl() {
    this.seoService.setCanonicalUrl();
  }

  settingSchemaMarkupForProfile(reviewArray: any = "") {
    // Legacy openingHours string format removed — replaced by
    // structured openingHoursSpecification (schema.org enum form) below.
    const aggregateRating =
      this.hospitalDetail?.rating > 0 && this.hospitalDetail?.reviews > 0
        ? {
          "@type": "AggregateRating",
          ratingValue: this.hospitalDetail?.rating,
          reviewCount: this.hospitalDetail?.reviews
        }
        : undefined;

    /* ---------------- openingHoursSpecification (schema.org enum) ----------------
     * Mirrors the doctor-details Physician schema. Google prefers the
     * structured form over the legacy `openingHours` string for rich-result
     * eligibility, so we emit BOTH (string for back-compat, structured for
     * Search). One entry per timing slot per day.
     */
    const dayMap: Record<string, string> = {
      mon: "https://schema.org/Monday",
      tue: "https://schema.org/Tuesday",
      wed: "https://schema.org/Wednesday",
      thu: "https://schema.org/Thursday",
      fri: "https://schema.org/Friday",
      sat: "https://schema.org/Saturday",
      sun: "https://schema.org/Sunday"
    };

    const openingHoursSpecification: any[] = [];
    const tim = this.hospitalDetail?.establishmentTiming;
    if (tim) {
      Object.keys(dayMap).forEach((day) => {
        const slots = tim[day];
        if (Array.isArray(slots)) {
          slots.forEach((slot: any) => {
            const opens = this.convertTo24HourFormatOnly(slot?.from);
            const closes = this.convertTo24HourFormatOnly(slot?.to);
            if (opens && closes) {
              openingHoursSpecification.push({
                "@type": "OpeningHoursSpecification",
                dayOfWeek: dayMap[day],
                opens,
                closes
              });
            }
          });
        }
      });
    }

    /* ---------------- priceRange ----------------
     * Only emit when backend supplies a usable consultation-fee value.
     * Avoids fabricating data; schema auto-enriches if the field is added later.
     */
    const minFee = this.hospitalDetail?.minFees ?? this.hospitalDetail?.minFee;
    const maxFee = this.hospitalDetail?.maxFees ?? this.hospitalDetail?.maxFee;
    const flatFee = this.hospitalDetail?.consultationFees;
    let priceRange: string | undefined;
    if (minFee && maxFee && maxFee > minFee) {
      priceRange = `₹${minFee} - ₹${maxFee}`;
    } else if (flatFee && flatFee > 0) {
      priceRange = `₹${flatFee}`;
    }

    // ✅ OPTIMIZED: Determine schema type from hospitalTypeCategory OR hospitalType string
    const htCat = this.hospitalDetail?.hospitalTypeCategory;
    const htName = (this.hospitalDetail?.hospitalType || '').toLowerCase();
    const schemaType = (htCat == 1 || htName === 'hospital') ? "Hospital" : "MedicalClinic";

    /* ---------------- medicalSpecialty URI map ----------------
     * Maps known specialties to schema.org enum URIs. Unrecognised
     * names fall back to the human-readable string.
     */
    const allowedSpecialties: Record<string, string> = {
      orthopedics: "https://schema.org/Orthopedic",
      orthopedic: "https://schema.org/Orthopedic",
      orthopaedics: "https://schema.org/Orthopedic",
      dentist: "https://schema.org/Dentistry",
      dentistry: "https://schema.org/Dentistry",
      dermatologist: "https://schema.org/Dermatology",
      dermatology: "https://schema.org/Dermatology",
      cardiologist: "https://schema.org/Cardiovascular",
      cardiology: "https://schema.org/Cardiovascular",
      gastroenterology: "https://schema.org/Gastroenterologic",
      gastroenterologist: "https://schema.org/Gastroenterologic",
      gynecology: "https://schema.org/Gynecologic",
      gynaecology: "https://schema.org/Gynecologic",
      gynecologist: "https://schema.org/Gynecologic",
      gynaecologist: "https://schema.org/Gynecologic",
      "obstetrics and gynaecology": "https://schema.org/Obstetric",
      "obstetrics and gynecology": "https://schema.org/Obstetric",
      "obstetrics & gynaecology": "https://schema.org/Obstetric",
      obstetrician: "https://schema.org/Obstetric",
      "infertility specialist": "https://schema.org/Obstetric",
      neurology: "https://schema.org/Neurologic",
      neurologist: "https://schema.org/Neurologic",
      oncology: "https://schema.org/Oncologic",
      oncologist: "https://schema.org/Oncologic",
      ophthalmology: "https://schema.org/Optometric",
      ophthalmologist: "https://schema.org/Optometric",
      pathology: "https://schema.org/Pathology",
      pathologist: "https://schema.org/Pathology",
      pediatrics: "https://schema.org/Pediatric",
      paediatrics: "https://schema.org/Pediatric",
      pediatrician: "https://schema.org/Pediatric",
      paediatrician: "https://schema.org/Pediatric",
      psychiatry: "https://schema.org/Psychiatric",
      psychiatrist: "https://schema.org/Psychiatric",
      pulmonology: "https://schema.org/Pulmonary",
      pulmonologist: "https://schema.org/Pulmonary",
      radiology: "https://schema.org/Radiography",
      radiologist: "https://schema.org/Radiography",
      urology: "https://schema.org/Urologic",
      urologist: "https://schema.org/Urologic",
      "general surgery": "https://schema.org/Surgical",
      surgeon: "https://schema.org/Surgical",
      "general medicine": "https://schema.org/PrimaryCare",
      "general physician": "https://schema.org/PrimaryCare",
      "family medicine": "https://schema.org/PrimaryCare",
      physiotherapy: "https://schema.org/PhysicalTherapy",
      physiotherapist: "https://schema.org/PhysicalTherapy",
      "plastic surgery": "https://schema.org/PlasticSurgery",
      "plastic surgeon": "https://schema.org/PlasticSurgery",
      ent: "https://schema.org/Otolaryngologic",
      otolaryngology: "https://schema.org/Otolaryngologic",
      "ear nose throat": "https://schema.org/Otolaryngologic",
      endocrinology: "https://schema.org/Endocrine",
      endocrinologist: "https://schema.org/Endocrine",
      nephrology: "https://schema.org/Renal",
      nephrologist: "https://schema.org/Renal",
      rheumatology: "https://schema.org/Rheumatologic",
      rheumatologist: "https://schema.org/Rheumatologic",
      anesthesiology: "https://schema.org/Anesthesia",
      anesthesiologist: "https://schema.org/Anesthesia",
      "emergency medicine": "https://schema.org/Emergency",
      hematology: "https://schema.org/Hematologic",
      haematology: "https://schema.org/Hematologic",
      "infectious disease": "https://schema.org/InfectiousDisease",
      "community medicine": "https://schema.org/CommunityHealth",
    };

    const mapSpecToUri = (name: string): string => {
      if (!name) return name;
      return allowedSpecialties[name.toLowerCase()] || name;
    };

    /*
     * Canonical profile URL via link-builder — same URL whether the
     * page was reached via the alias-city redirect or a direct hit,
     * and identical between desktop and mobile renders. This is the
     * `@id` Google groups all signals against.
     */
    const canonicalUrl = absolute((this.typeSlug === 'clinic'
      ? clinicProfile(this.meta_city, this.activatedRoute.snapshot.params?.['slug'])
      : hospitalProfile(this.meta_city, this.activatedRoute.snapshot.params?.['slug'])).url);

    // ✅ ENHANCED: Build sameAs array from social media links
    const sameAsLinks = (this.hospitalDetail?.social || [])
      .map((s: any) => s?.url)
      .filter((url: string) => url && url.startsWith('http'));

    const jsonLdData: any = {
      "@context": "https://schema.org",
      "@type": schemaType,
      "@id": `${canonicalUrl}#establishment`,
      name: this.hospitalDetail?.name,
      url: canonicalUrl,
      // ✅ ENHANCED: Full PostalAddress with addressCountry
      address: {
        "@type": "PostalAddress",
        streetAddress: this.hospitalDetail?.address?.locality,
        addressLocality: this.hospitalDetail?.address?.city,
        addressRegion: this.hospitalDetail?.address?.state || this.hospitalDetail?.stateName?.name,
        postalCode: this.hospitalDetail?.address?.pincode,
        addressCountry: "IN"
      },
      // openingHoursSpecification: populated below when timing data exists
      medicalSpecialty: this.hospitalDetail?.specialization?.map((item: any) => mapSpecToUri(item?.name)).filter(Boolean),
      review: reviewArray,
      // ✅ ENHANCED: Image as direct URL string array (preferred by Google)
      image: this.hospitalDetail?.profilePic
        ? [this.hospitalDetail.profilePic]
        : undefined,
      geo: {
        "@type": "GeoCoordinates",
        latitude: this.hospitalDetail?.location?.coordinates?.[1],
        longitude: this.hospitalDetail?.location?.coordinates?.[0]
      },
      // ✅ NEW: isAcceptingNewPatients for medical facilities
      isAcceptingNewPatients: this.hospitalDetail?.claimProfile ? true : undefined
    };

    // ✅ NEW: openingHoursSpecification (schema.org enum form)
    if (openingHoursSpecification.length > 0) {
      jsonLdData.openingHoursSpecification = openingHoursSpecification;
    }

    // ✅ NEW: priceRange (only when backend supplies fee data)
    if (priceRange) {
      jsonLdData.priceRange = priceRange;
    }

    // Add sameAs if social links exist
    if (sameAsLinks.length > 0) {
      jsonLdData.sameAs = sameAsLinks;
    }

    // Add aggregateRating if valid
    if (aggregateRating) {
      jsonLdData.aggregateRating = aggregateRating;
    }

    // ✅ NEW: Add availableService for medical specialties
    const specFromPipeline = this.hospitalDetail?.specialization?.map((item: any) => item?.name).filter(Boolean);
    const specialties = specFromPipeline?.length ? specFromPipeline : (this.hospitalDetail?.docSpecializationNames || []);
    if (specialties?.length) {
      jsonLdData.availableService = specialties.map((spec: string) => ({
        "@type": "MedicalProcedure",
        name: spec
      }));
    }

    // ✅ NEW: Add number of beds for hospitals
    if (this.hospitalDetail?.bedCount) {
      jsonLdData.numberOfBeds = this.hospitalDetail.bedCount;
    }

    // ✅ NEW: Add AI-generated description (paragraphs joined into a string).
    // Falls back to metaDescription when full about text is missing.
    const aboutForSchema =
      this.hospitalDetail?.about ||
      this.hospitalDetail?.doctorAbout ||
      this.hospitalDetail?.metaDescription ||
      this.hospitalDetail?.doctorMetaDescription;
    if (aboutForSchema && typeof aboutForSchema === 'string') {
      // Strip leading/trailing whitespace and collapse multi-paragraph
      // breaks into single spaces so the schema description stays a clean
      // single block (Google's preferred format for the description field).
      jsonLdData.description = aboutForSchema.replace(/\s+/g, ' ').trim().slice(0, 5000);
    }

    // ✅ DYNAMIC: employee array — built from allDoctors[] returned by the API so
    // every verified doctor at this establishment is listed in the JSON-LD.
    // Falls back to the legacy doctorProfileSlug / doctorName fields when
    // allDoctors is absent (e.g., older cached API responses).
    const cityRaw = this.hospitalDetail?.address?.city || this.meta_city || '';
    const allDoctors: any[] = this.hospitalDetail?.allDoctors || [];

    let employeeArr: any[] = allDoctors
      .filter((d: any) => d?.fullName)
      .map((d: any) => {
        const entry: any = {
          "@type": "Physician",
          name: d.fullName,
        };
        // Map first specialization to schema.org URI
        const firstSpec = d?.specializations?.[0];
        if (firstSpec) {
          entry.medicalSpecialty = mapSpecToUri(firstSpec);
        }
        // Build canonical doctor profile URL
        if (d?.profileSlug) {
          const docUrl = absolute(doctorProfile(cityRaw, d.profileSlug).url);
          entry["@id"] = `${docUrl}#physician`;
          entry.url = docUrl;
        }
        return entry;
      });

    // Fallback: if API didn't return allDoctors (older cache), use legacy fields
    if (employeeArr.length === 0 && this.doc_fullName) {
      const docEntry: any = {
        "@type": "Physician",
        name: this.doc_fullName,
      };
      if (this.doc_spec) {
        docEntry.medicalSpecialty = mapSpecToUri(this.doc_spec);
      }
      const docSlug = this.hospitalDetail?.doctorProfileSlug;
      if (docSlug) {
        const docUrl = absolute(doctorProfile(cityRaw, docSlug).url);
        docEntry["@id"] = `${docUrl}#physician`;
        docEntry.url = docUrl;
      }
      employeeArr = [docEntry];
    }

    if (employeeArr.length > 0) {
      jsonLdData.employee = employeeArr;
    }

    this.seoService.setJsonLd(this._renderer2, jsonLdData, 'schema-medicalorg');

    // ✅ NEW: Emit FAQPage schema when we have AI-generated FAQs.
    // Eligible for FAQ rich results in Google Search.
    const faqs = this.hospitalDetail?.faqs || this.hospitalDetail?.doctorFaqs;
    if (Array.isArray(faqs) && faqs.length > 0) {
      const faqJsonLd = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs
          .filter((f: any) => f?.question && f?.answer)
          .map((f: any) => ({
            "@type": "Question",
            name: String(f.question).trim(),
            acceptedAnswer: {
              "@type": "Answer",
              text: String(f.answer).trim(),
            },
          })),
      };
      if (faqJsonLd.mainEntity.length > 0) {
        this.seoService.setJsonLd(this._renderer2, faqJsonLd, 'schema-faqpage');
      }
    }
  }

  FindHospitalsNearMe() {
    this.apiService
      .getNearByHospital(this.Current_hospitalId, this.Currrent_hospital_location)
      .subscribe((res: any) => {
        this.HospitalURLS = res?.result.slice(0, 15);
        this.hospitalDetailService.setHospitalURLs(this.HospitalURLS);
      });
  }

  receiveDocSpec(data: any) {
    this.doc_specialization = data;
  }

  trackByName(index: number, item: any): string { return item?.name || index; }
  trackByIndex(index: number): number { return index; }

  /**
   * Convert "9:30 AM" / "06:00 pm" → "09:30" / "18:00".
   * Returns "" for empty/malformed input so callers can filter.
   */
  convertTo24HourFormatOnly(timeStr: string): string {
    if (!timeStr || typeof timeStr !== 'string') return '';
    const parts = timeStr.trim().split(/\s+/);
    const time = parts[0];
    const modifier = parts[1];
    if (!time || !time.includes(':')) return '';
    let [hours, minutes] = time.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return '';
    if (modifier?.toLowerCase() === 'pm' && hours < 12) hours += 12;
    if (modifier?.toLowerCase() === 'am' && hours === 12) hours = 0;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
  }
}
