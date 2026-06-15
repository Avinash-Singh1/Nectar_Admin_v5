import { Component, Inject, OnInit, Renderer2, DOCUMENT, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from "@angular/router";
import { DomSanitizer, SafeHtml, Title } from "@angular/platform-browser";
import { combineLatest, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { API_ENDPOINTS } from "src/app/config/api.constant";
import { ApiService } from "src/app/services/api.service";
import { SeoService } from "src/app/services/seo.service";
import { CommonService } from "src/app/services/common.service";
import { ToastrService } from "ngx-toastr";
import {
  SITE_ORIGIN,
  cityHome,
  treatmentsInCity,
  treatmentDepartment,
  treatmentProcedure,
  slug as slugify,
} from "src/app/shared/utils/link-builder";
import { toMedicalSpecialty } from 'src/app/shared/utils/medical-specialty-map';
import { environment } from "src/environments/environment";

@Component({
  standalone: false,
  selector: "app-treatment-page",
  templateUrl: "./treatment-page.component.html",
  styleUrls: ["./treatment-page.component.scss"] })
export class TreatmentPageComponent implements OnInit {
  treatment: any;
  slug: string = "";
  city: string = "";
  department: string = "";
  faqArray: any[] = [];
  faqOverviewArray: any[] = [];
  doctors: any[] = [];
  hospitals: any[] = [];
  reviews: any[] = [];
  relatedTreatments: any[] = [];
  cityCustomContent: string = "";
  isExpanded: boolean[] = [];
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  activeSection = "overview";

  phoneNumber = environment.mobile;
  message = "";

  // Sidebar lead form (desktop)
  sidebarForm = { name: '', phone: '', city: '' };
  sidebarFormSubmitted = false;

  // Mobile lead form
  mobileForm = { name: '', phone: '', city: '' };
  mobileFormSubmitted = false;
  showMobileForm = false;

  // Table of contents sections — dynamically filtered
  allTocSections = [
    { id: "overview", label: "Overview", key: "description" },
    { id: "symptoms", label: "Symptoms", key: "symptoms" },
    { id: "types", label: "Types", key: "typesOfSurgery" },
    { id: "procedure", label: "Procedure", key: "procedureSteps" },
    { id: "benefits", label: "Benefits", key: "benefits" },
    { id: "recovery", label: "Recovery", key: "recoveryTimeline" },
    { id: "cost", label: "Cost", key: "costRange" },
    { id: "doctors", label: "Doctors", key: "_doctors" },
    { id: "faq", label: "FAQ", key: "_faq" },
  ];

  constructor(
    private apiService: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer,
    private title: Title,
    private seoService: SeoService,
    private renderer: Renderer2,
    private commonService: CommonService,
    private toastr: ToastrService,
    @Inject(DOCUMENT) private document: any) {}

  ngOnInit(): void {
    const parentParams$ = this.route.parent ? this.route.parent.paramMap : this.route.paramMap;
    combineLatest([this.route.paramMap, parentParams$]).subscribe(([params, parentParams]) => {
      this.slug = params.get("slug") || "";
      this.city = parentParams.get("city") || params.get("city") || "";
      this.department = params.get("department") || "";

      if (this.slug) {
        this.loadAllData();
      }
    });
  }

  /**
   * Load all page data in parallel via forkJoin so that setMetaTags()
   * and setJsonLd() are called only ONCE after every response is available.
   * This is critical for SSR: Angular serializes the HTML after the zone
   * stabilises — if schemas are injected inside individual subscribe()
   * callbacks they may fire after serialization and be invisible to crawlers.
   */
  loadAllData(): void {
    const treatmentEndpoint = this.city
      ? `${API_ENDPOINTS.patient.treatmentBySlug}/${this.slug}/city/${this.city}`
      : `${API_ENDPOINTS.patient.treatmentBySlug}/${this.slug}`;

    const doctorParams: any = { page: 1, size: 6 };
    if (this.city) doctorParams.city = this.city;

    const hospitalParams: any = { page: 1, size: 6 };
    if (this.city) hospitalParams.city = this.city;

    forkJoin({
      treatment: this.apiService.get(treatmentEndpoint, {}).pipe(catchError(() => of(null))),
      doctors:   this.apiService.get(`${API_ENDPOINTS.patient.treatmentDoctors}/${this.slug}/doctors`, doctorParams).pipe(catchError(() => of(null))),
      hospitals: this.apiService.get(`${API_ENDPOINTS.patient.treatmentHospitals}/${this.slug}/hospitals`, hospitalParams).pipe(catchError(() => of(null))),
      faqs:      this.apiService.get(API_ENDPOINTS.patient.faqSurgeryWise, { slug: this.slug }).pipe(catchError(() => of(null))),
      overviewFaqs: this.apiService.get(API_ENDPOINTS.patient.OverviewfaqSurgeryWise, { slug: this.slug }).pipe(catchError(() => of(null))),
      reviews:   this.apiService.get(API_ENDPOINTS.doctor.pateintReview, { slug: this.slug, city: this.city || '' }).pipe(catchError(() => of(null))),
    }).subscribe((data: any) => {
      // ── Treatment ──
      const rawTreatment = data.treatment?.result || null;
      if (!rawTreatment) return;

      const formattedCity = this.cityLabel;
      this.treatment = this.replaceCityVariable(rawTreatment, formattedCity);

      this.relatedTreatments = this.treatment?.relatedTreatments || [];
      this.cityCustomContent = this.replaceCityVariable(this.treatment?.cityData?.customContent || '', formattedCity);
      this.message = `Hi Nectar+ Health, I'm interested in learning more about ${this.treatment?.title}. Can you provide me with some more information?`;

      // Redirect to canonical URL if department slug in URL doesn't match DB
      const actualDeptSlug = this.treatment?.departmentId?.slug;
      if (actualDeptSlug && this.department && actualDeptSlug !== this.department) {
        this.department = actualDeptSlug;
        const c = this.city || 'delhi';
        this.router.navigate(['/', c, 'treatment', actualDeptSlug, this.slug], { replaceUrl: true });
        return;
      }
      if (actualDeptSlug && !this.department) {
        this.department = actualDeptSlug;
      }

      // ── Doctors ──
      this.doctors = data.doctors?.result?.data || [];

      // ── Hospitals ──
      this.hospitals = data.hospitals?.result?.data || [];

      // ── FAQs ──
      const rawFaqArray = data.faqs?.result?.data || [];
      this.faqArray = this.replaceCityVariable(rawFaqArray, formattedCity);
      this.isExpanded = this.faqArray.map(() => false);
      const rawFaqOverviewArray = data.overviewFaqs?.result?.data || [];
      this.faqOverviewArray = this.replaceCityVariable(rawFaqOverviewArray, formattedCity);

      // ── Reviews ──
      this.reviews = data.reviews?.result?.data || data.reviews?.result || [];

      // ── SEO — called once, after ALL data is available ──
      // This ensures FAQPage, Physician, AggregateRating, and doctor
      // schemas all have their data when injected into <head>, making
      // them visible in the SSR-serialized HTML that crawlers receive.
      this.setMetaTags();
      this.setJsonLd();
    });
  }

  setMetaTags() {
    const t = this.treatment;
    const cityLabel = this.city
      ? this.city.charAt(0).toUpperCase() + this.city.slice(1).replace(/-/g, ' ')
      : "India";

    // Task 3: City-specific title & description for unique SEO per city
    const pageTitle =
      t?.seoTitle ||
      `${t?.title} in ${cityLabel} - Cost, Doctors & Hospitals | NectarPlus`;

    const description =
      t?.seoDescription ||
      `Find the best ${t?.title} doctors & hospitals in ${cityLabel}. ` +
      `Compare costs${t?.costRange?.min ? ' (₹' + t.costRange.min.toLocaleString('en-IN') + ' - ₹' + (t.costRange?.max || '').toLocaleString('en-IN') + ')' : ''}, ` +
      `read patient reviews, and book a free consultation.`;

    this.title.setTitle(pageTitle);
    this.seoService.updateTags([
      { name: "description", content: description },
      { property: "og:title", content: pageTitle },
      { property: "og:type", content: "article" },
      { property: "og:url", content: this.seoService.getCurrentCanonicalUrl() },
      { property: "og:image", content: t?.imageUrl || `${SITE_ORIGIN}/assets/images/Nectar%20Footer%20Desktop%20Logo.png` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: `${t?.title} in ${cityLabel} — NectarPlus Health` },
      { property: "og:description", content: description },
      { property: "og:site_name", content: "NectarPlus Health" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: pageTitle },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: t?.imageUrl || `${SITE_ORIGIN}/assets/images/Nectar%20Footer%20Desktop%20Logo.png` },
      { name: "twitter:site", content: "@nectarhealth_IN" },
      { name: "geo.region", content: "IN" },
      { name: "geo.placename", content: cityLabel },
    ]);

    // Ensure indexable
    this.seoService.indexAndFollowRobot();
    // City-specific canonical URL
    this.setCityCanonical();
    // hreflang tags for city variants
    this.setHreflangTags();
  }

  private setCityCanonical() {
    const deptSlug = this.treatment?.departmentId?.slug || this.department || '';
    const canonicalUrl = `https://nectarplus.health/${this.city}/treatment/${deptSlug}/${this.slug}`;
    this.seoService.setCanonicalUrl(canonicalUrl);
  }

  private setHreflangTags() {
    // Remove old hreflang tags
    this.document.querySelectorAll('link[hreflang]').forEach((el: Element) => el.remove());
    const head = this.document.head;
    const topCities = [
      'delhi', 'mumbai', 'bangalore', 'hyderabad', 'chennai',
      'kolkata', 'pune', 'ahmedabad', 'jaipur', 'lucknow',
    ];
    for (const c of topCities) {
      const link = this.document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', 'en-IN');
      link.setAttribute('href', `https://nectarplus.health/${c}/treatment/${this.department}/${this.slug}`);
      head.appendChild(link);
    }
    // x-default
    const xDefault = this.document.createElement('link');
    xDefault.setAttribute('rel', 'alternate');
    xDefault.setAttribute('hreflang', 'x-default');
    xDefault.setAttribute('href', `https://nectarplus.health/delhi/treatment/${this.department}/${this.slug}`);
    head.appendChild(xDefault);
  }

  setJsonLd() {
    const t = this.treatment;
    if (!t) return;

    const cityLabel = this.city
      ? this.city.charAt(0).toUpperCase() + this.city.slice(1).replace(/-/g, ' ')
      : 'India';

    // Task 3: City-specific MedicalProcedure schema with areaServed
    const actualDept = this.treatment?.departmentId?.slug || this.department;
    const procedureUrl = `${SITE_ORIGIN}${treatmentProcedure(this.city, actualDept, this.slug).url}`;
    const procedureSchema: any = {
      "@context": "https://schema.org",
      "@type": "MedicalProcedure",
      name: `${t.title} in ${cityLabel}`,
      description: t.seoDescription || "",
      image: t.imageUrl || "",
      url: procedureUrl,
      areaServed: {
        "@type": "City",
        name: cityLabel,
        containedInPlace: { "@type": "Country", name: "India" } } };

    if (t.createdAt) {
      procedureSchema.datePublished = new Date(t.createdAt).toISOString().split('T')[0];
    }
    if (t.updatedAt) {
      procedureSchema.dateModified = new Date(t.updatedAt).toISOString().split('T')[0];
    }

    // procedureType — default SurgicalProcedure
    if (t.procedureType) {
      procedureSchema.procedureType = t.procedureType;
    }

    // bodyLocation
    if (t.bodyLocation) {
      procedureSchema.bodyLocation = t.bodyLocation;
    }

    // alternateName — array of alternate names
    if (t.alternativeNames?.length) {
      procedureSchema.alternateName = t.alternativeNames;
    }

    // howPerformed — maps to procedureSteps
    if (t.procedureSteps) {
      procedureSchema.howPerformed = t.procedureSteps.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    // preparation — maps to preparationSteps
    if (t.preparationSteps) {
      procedureSchema.preparation = t.preparationSteps.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    if (t.costRange?.min || t.costRange?.max) {
      procedureSchema.offers = {
        "@type": "AggregateOffer",
        priceCurrency: t.costRange?.currency || "INR",
        lowPrice: t.costRange?.min,
        highPrice: t.costRange?.max,
        offerCount: this.hospitals?.length || 1,
        seller: {
          "@type": "Organization",
          name: "NectarPlus Health",
          url: "https://nectarplus.health"
        },
        areaServed: cityLabel };
    }

    // Merge AggregateRating into the MedicalProcedure schema (not a separate block)
    // to avoid duplicate MedicalProcedure schemas flagged by validators.
    if (this.reviews?.length) {
      const validReviews = this.reviews.filter((r: any) => {
        const pts = r.totalPoint || r.rating || 0;
        return (typeof pts === 'number' ? pts : parseFloat(pts) || 0) > 0;
      });
      if (validReviews.length) {
        const totalRating = validReviews.reduce((sum: number, r: any) => {
          const pts = r.totalPoint || r.rating || 0;
          return sum + (typeof pts === 'number' ? pts : parseFloat(pts) || 0);
        }, 0);
        procedureSchema.aggregateRating = {
          "@type": "AggregateRating",
          ratingValue: (totalRating / validReviews.length).toFixed(1),
          reviewCount: validReviews.length,
          bestRating: "5",
          worstRating: "1",
        };
      }
    }

    // BreadcrumbList schema — URLs derived from shared link-builder so
    // that crumb @ids match the page canonical exactly.
    const c = this.city || 'delhi';
    // Prefer the treatment's actual department slug (from DB) over the URL param.
    // This ensures the breadcrumb reflects the real categorisation even when
    // accessed via an old/incorrect department URL.
    const departmentSlug = t.departmentId?.slug || this.department || '';
    const deptName = t.departmentId?.name || '';
    const deptLabel = deptName || (departmentSlug
      ? departmentSlug.split('-').filter(Boolean)
          .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      : '');
    const siteOrigin = SITE_ORIGIN; // e.g. https://nectarplus.health
    const breadcrumbs = [
      { position: 1, name: "Home", item: `${siteOrigin}/` },
      {
        position: 2,
        name: c.charAt(0).toUpperCase() + c.slice(1),
        item: `${siteOrigin}${cityHome(c).url}` },
      {
        position: 3,
        name: "Treatments",
        item: `${siteOrigin}${treatmentsInCity(c).url}` },
    ];
    if (departmentSlug && deptLabel) {
      breadcrumbs.push({
        position: breadcrumbs.length + 1,
        name: deptLabel,
        item: `${siteOrigin}${treatmentDepartment(c, departmentSlug).url}` });
    }
    breadcrumbs.push({
      position: breadcrumbs.length + 1,
      name: t.title,
      item: `${siteOrigin}${treatmentProcedure(c, departmentSlug, this.slug).url}` });

    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbs.map((b) => ({
        "@type": "ListItem",
        position: b.position,
        name: b.name,
        item: { "@id": b.item } })) };

    this.seoService.setJsonLd(this.renderer, procedureSchema, 'schema-medicalprocedure');
    this.seoService.setJsonLd(this.renderer, breadcrumbSchema, 'schema-breadcrumblist-page');

    // P14 (Phase 15 / E-E-A-T): treatment pages are YMYL surgical content;
    // pair the MedicalProcedure with a MedicalWebPage that declares the
    // intended audience plus a `lastReviewed` / `reviewedBy` chain so Google
    // can attribute medical authority to the page.
    const reviewIso = (t?.updatedAt ? new Date(t.updatedAt) : new Date())
      .toISOString();

    // Use actual medical reviewer if available, fall back to board name
    const reviewedBy: any = t.medicalReviewer?.name
      ? {
          "@type": "Physician",
          name: t.medicalReviewer.name,
          ...(t.medicalReviewer.qualification ? { description: t.medicalReviewer.qualification } : {}),
          ...(t.medicalReviewer.specialization ? { medicalSpecialty: toMedicalSpecialty(t.medicalReviewer.specialization) } : {}),
          // sameAs: link to doctor's NectarPlus profile for verifiable identity (E-E-A-T)
          ...(t.medicalReviewer.doctorId ? {
            url: `${SITE_ORIGIN}/${c}/doctor/${t.medicalReviewer.doctorId}`,
            sameAs: `${SITE_ORIGIN}/${c}/doctor/${t.medicalReviewer.doctorId}`,
          } : {}),
        }
      : {
          "@type": "Person",
          name: "Nectar Plus Medical Review Board",
          jobTitle: "Medical Content Reviewer",
          url: `${SITE_ORIGIN}/about-us/about`,
          sameAs: `${SITE_ORIGIN}/about-us/about`,
        };

    const medicalWebPage = {
      "@context": "https://schema.org",
      "@type": "MedicalWebPage",
      name: t?.title,
      url: `${SITE_ORIGIN}${treatmentProcedure(c, departmentSlug, this.slug).url}`,
      about: { "@type": "MedicalProcedure", name: t?.title },
      audience: { "@type": "MedicalAudience", audienceType: "Patient" },
      lastReviewed: reviewIso,
      reviewedBy,
      // author — E-E-A-T: who wrote the content
      author: t.author?.name ? {
        "@type": "Person",
        name: t.author.name,
        ...(t.author.role ? { jobTitle: t.author.role } : {}),
        worksFor: { "@type": "Organization", name: "NectarPlus Health", url: `${SITE_ORIGIN}/` },
      } : {
        "@type": "Organization",
        name: "NectarPlus Health Editorial Team",
        url: `${SITE_ORIGIN}/about-us/about`,
      },
      // disclaimer — required for YMYL medical content per Google's E-E-A-T guidelines
      ...(t.medicalDisclaimer ? { disclaimer: t.medicalDisclaimer } : {
        disclaimer: "This content is for informational purposes only and should not replace professional medical consultation, diagnosis, or treatment. Always consult a qualified healthcare professional.",
      }),
      // publisher — ties the page to the MedicalOrganization entity
      publisher: {
        "@type": "MedicalOrganization",
        "@id": `${SITE_ORIGIN}/#medicalorganization`,
        name: "NectarPlus Health",
      },
    };
    this.seoService.setJsonLd(this.renderer, medicalWebPage, 'schema-medicalwebpage');

    // FAQPage schema — merge both faqArray and faqOverviewArray
    const allFaqs = [...(this.faqArray || []), ...(this.faqOverviewArray || [])];
    if (allFaqs.length) {
      const faqSchema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: allFaqs.map((f: any) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.answer } })) };
      this.seoService.setJsonLd(this.renderer, faqSchema, 'schema-faqpage');
    }

    // Physician schema for medical reviewer
    if (t.medicalReviewer?.name) {
      const physicianSchema: any = {
        "@context": "https://schema.org",
        "@type": "Physician",
        name: t.medicalReviewer.name };
      if (t.medicalReviewer.qualification) {
        physicianSchema.description = t.medicalReviewer.qualification;
      }
      if (t.medicalReviewer.specialization) {
        physicianSchema.medicalSpecialty = toMedicalSpecialty(t.medicalReviewer.specialization);
      }
      this.seoService.setJsonLd(this.renderer, physicianSchema, 'schema-physician');
    }

    // VideoObject schema — emitted when a videoUrl is present
    if (t.videoUrl) {
      const videoSchema: any = {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        name: `${t.title} — Procedure Video`,
        description: t.seoDescription || `Watch a detailed video about ${t.title} procedure, recovery, and what to expect.`,
        thumbnailUrl: t.imageUrl || "",
        uploadDate: t.publishedAt
          ? new Date(t.publishedAt).toISOString().split('T')[0]
          : new Date(t.createdAt || Date.now()).toISOString().split('T')[0],
        contentUrl: t.videoUrl,
        embedUrl: t.videoUrl,
        publisher: {
          "@type": "Organization",
          name: "NectarPlus Health",
          logo: {
            "@type": "ImageObject",
            url: `${SITE_ORIGIN}/assets/images/svg/nectarLogo.png`,
          },
        },
      };
      this.seoService.setJsonLd(this.renderer, videoSchema, 'schema-videoobject');
    }

    // Hospital schema for top hospitals
    if (this.hospitals?.length) {
      this.hospitals.slice(0, 3).forEach((hosp: any, idx: number) => {
        const hospitalSchema: any = {
          "@context": "https://schema.org",
          "@type": "Hospital",
          name: hosp.hospitalName };
        if (hosp.address?.city) {
          hospitalSchema.address = {
            "@type": "PostalAddress",
            addressLocality: hosp.address.city };
          if (hosp.address.locality) {
            hospitalSchema.address.streetAddress = hosp.address.locality;
          }
        }
        if (hosp.profilePic) {
          hospitalSchema.image = hosp.profilePic;
        }
        // Each top-hospital gets its own id so they don't overwrite each other.
        this.seoService.setJsonLd(this.renderer, hospitalSchema, `schema-treatment-hospital-${idx}`);
      });
    }

    // Physician ItemList — one entry per doctor card shown on the page.
    // Enables doctor rich results in SERP for this treatment page.
    if (this.doctors?.length) {
      const doctorListSchema = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `Best ${t.title} Doctors in ${cityLabel}`,
        numberOfItems: this.doctors.length,
        itemListElement: this.doctors.map((doc: any, idx: number) => {
          // API returns doctor name nested under userId.fullName
          const docName = doc.userId?.fullName || doc.fullName || doc.doctorName || doc.name || '';
          const docSlug = doc.slug || doc.profileSlug || '';
          const docUrl = docSlug ? `${SITE_ORIGIN}/${c}/doctor/${docSlug}` : '';
          const physicianItem: any = {
            "@type": "Physician",
            name: docName,
          };
          if (docUrl) physicianItem.url = docUrl;
          if (doc.userId?.profilePic || doc.profilePic) {
            physicianItem.image = doc.userId?.profilePic || doc.profilePic;
          }
          if (doc.experience) physicianItem.description = `${doc.experience} years experience`;
          if (doc.specialization?.[0]?.name) {
            physicianItem.medicalSpecialty = toMedicalSpecialty(doc.specialization[0].name);
          }
          const city = doc.city || doc.address?.city || doc.establishment?.address?.city;
          if (city) {
            physicianItem.address = {
              "@type": "PostalAddress",
              addressLocality: city,
              addressCountry: "IN",
            };
          }
          if (doc.rating && parseFloat(doc.rating) > 0) {
            physicianItem.aggregateRating = {
              "@type": "AggregateRating",
              ratingValue: String(doc.rating),
              reviewCount: doc.totalreviews || 1,
              bestRating: "5",
              worstRating: "1",
            };
          }
          return { "@type": "ListItem", position: idx + 1, item: physicianItem };
        }),
      };
      this.seoService.setJsonLd(this.renderer, doctorListSchema, 'schema-doctor-itemlist');
    }

    // MedicalOrganization — NectarPlus as the healthcare provider.
    // Establishes organizational E-E-A-T authority for YMYL medical content.
    const medOrgSchema = {
      "@context": "https://schema.org",
      "@type": "MedicalOrganization",
      "@id": `${SITE_ORIGIN}/#medicalorganization`,
      name: "NectarPlus Health",
      url: `${SITE_ORIGIN}/`,
      logo: `${SITE_ORIGIN}/assets/images/Nectar%20Footer%20Desktop%20Logo.png`,
      description: "NectarPlus Health connects patients with verified doctors, hospitals, and surgical specialists across India.",
      areaServed: { "@type": "Country", name: "India" },
      sameAs: [
        "https://www.facebook.com/nectarplushealth",
        "https://twitter.com/nectarhealth_IN",
        "https://www.instagram.com/nectarplushealth/",
        "https://www.youtube.com/@nectarplushealth",
        "https://www.linkedin.com/company/nectar-plus-healthcare/",
      ],
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+91-88102-32143",
        contactType: "customer service",
        availableLanguage: ["English", "Hindi"],
        areaServed: "IN",
      },
    };
    this.seoService.setJsonLd(this.renderer, medOrgSchema, 'schema-medicalorganization');
  }

  sanitize(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html || "");
  }

  get whatsappLink(): string {
    const cleanPhone = this.phoneNumber.replace(/[^0-9+]/g, '');
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(this.message)}`;
  }

  replaceCityVariable(obj: any, cityLabel: string): any {
    if (!obj) return obj;
    if (typeof obj === 'string') {
      return obj.replace(/@?cityLabel/g, cityLabel);
    }
    if (Array.isArray(obj)) {
      return obj.map(item => this.replaceCityVariable(item, cityLabel));
    }
    if (typeof obj === 'object') {
      const result: any = {};
      for (const key of Object.keys(obj)) {
        result[key] = this.replaceCityVariable(obj[key], cityLabel);
      }
      return result;
    }
    return obj;
  }

  get cityLabel(): string {
    const c = this.city || 'delhi';
    return c
      .split('-')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  get visibleTocSections(): Array<{ id: string; label: string }> {
    return this.allTocSections.filter((s) => {
      if (s.key === "_doctors") return this.doctors?.length > 0;
      if (s.key === "_faq") return this.faqArray?.length > 0;
      if (s.key === "costRange") return this.treatment?.costRange?.min || this.treatment?.costRange?.max;
      return !!this.treatment?.[s.key];
    });
  }

  onEnquirySubmit(data: { name: string; phone: string; city: string }): void {
    const endpoint = API_ENDPOINTS.patient.surgeryEnquiry;
    const body = {
      name: data.name,
      phone: data.phone,
      city: data.city,
      surgeryName: this.treatment?.title || this.slug };
    this.apiService.post(endpoint, body).subscribe();
  }

  submitSidebarForm(): void {
    if (!this.sidebarForm.name || !this.sidebarForm.phone) return;
    const cleanPhone = this.sidebarForm.phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length !== 10) {
      this.toastr.error("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!this.sidebarForm.city) this.sidebarForm.city = this.city;
    this.onEnquirySubmit(this.sidebarForm);
    this.sidebarFormSubmitted = true;
  }

  submitMobileForm(): void {
    if (!this.mobileForm.name || !this.mobileForm.phone) return;
    const cleanPhone = this.mobileForm.phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length !== 10) {
      this.toastr.error("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!this.mobileForm.city) this.mobileForm.city = this.city;
    this.onEnquirySubmit(this.mobileForm);
    this.mobileFormSubmitted = true;
  }

  scrollTo(id: string) {
    if (this.isBrowser) {
      const el = this.document.getElementById(id);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 56;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
      this.activeSection = id;
    }
  }

  toggleFaq(index: number) {
    this.isExpanded[index] = !this.isExpanded[index];
  }
}
