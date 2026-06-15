import { Component, Inject, OnInit, Renderer2, DOCUMENT, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from "@angular/router";
import { DomSanitizer, SafeHtml, Title } from "@angular/platform-browser";
import { combineLatest } from 'rxjs';

import { API_ENDPOINTS } from "src/app/config/api.constant";
import { ApiService } from "src/app/services/api.service";
import { SeoService } from "src/app/services/seo.service";
import { environment } from "src/environments/environment";
import { absolute, home, cityHome, treatmentsInCity, treatmentDepartment, treatmentProcedure, SITE_ORIGIN } from "src/app/shared/utils/link-builder";

@Component({
  standalone: false,
  selector: "app-treatment-subtopic",
  templateUrl: "./treatment-subtopic.component.html",
  styleUrls: ["./treatment-subtopic.component.scss"] })
export class TreatmentSubtopicComponent implements OnInit {
  treatment: any;
  slug: string = "";
  city: string = "";
  department: string = "";
  subtopic: string = "";
  subtopicContent: string = "";
  subtopicLabel: string = "";
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  phoneNumber = environment.mobile;
  message = "";

  private subtopicLabels: Record<string, string> = {
    cost: "Cost Guide",
    recovery: "Recovery Guide",
    procedure: "Procedure Details",
    risks: "Risks & Complications",
    "success-rate": "Success Rate" };

  constructor(
    private apiService: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer,
    private title: Title,
    private seoService: SeoService,
    private renderer: Renderer2,
    @Inject(DOCUMENT) private document: any) {}

  ngOnInit(): void {
    const parentParams$ = this.route.parent ? this.route.parent.paramMap : this.route.paramMap;
    combineLatest([this.route.paramMap, parentParams$]).subscribe(([params, parentParams]) => {
      this.slug = params.get("slug") || "";
      this.city = parentParams.get("city") || params.get("city") || "";
      this.department = params.get("department") || "";
      this.subtopic = params.get("subtopic") || "";
      this.subtopicLabel =
        this.subtopicLabels[this.subtopic] || this.subtopic;

      if (this.slug && this.subtopic) {
        this.loadSubtopic();
      }
    });
  }

  loadSubtopic() {
    const cacheKey = `TREATMENT_SUB_${this.slug}_${this.subtopic}`;
    const endpoint = `${API_ENDPOINTS.patient.treatmentBySlug}/${this.slug}/${this.subtopic}`;

    this.apiService.get(endpoint, {})
      .subscribe((res: any) => {
        const formattedCity = this.cityLabel;
        this.treatment = this.replaceCityVariable(res?.result?.treatment, formattedCity);
        this.subtopicContent = this.replaceCityVariable(res?.result?.content || "", formattedCity);
        this.message = `Hi Nectar+ Health, I'm interested in ${this.treatment?.title} ${this.subtopicLabel}. Can you provide more information?`;
        this.setMetaTags();
        this.setJsonLd();
      });
  }

  setMetaTags() {
    const t = this.treatment;
    if (!t) return;

    const cityLabel = this.city
      ? this.city.charAt(0).toUpperCase() + this.city.slice(1)
      : "India";
    const pageTitle = `${t.title} ${this.subtopicLabel} in ${cityLabel} | NectarPlus`;

    this.title.setTitle(pageTitle);
    this.seoService.updateTags([
      { name: "description", content: `${this.subtopicLabel} for ${t.title} in ${cityLabel}. Comprehensive guide.` },
      { property: "og:title", content: pageTitle },
      { property: "og:type", content: "article" },
      { property: "og:url", content: absolute(this.router.url.split('?')[0]) },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: pageTitle },
    ]);
  }

  setJsonLd() {
    const t = this.treatment;
    if (!t) return;
    const c = this.city || 'delhi';
    const dept = this.department || t.departmentId?.slug || '';
    const subtopicUrl = absolute(this.router.url.split('?')[0]);

    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: { "@id": home().url } },
        {
          "@type": "ListItem",
          position: 2,
          name: (c.charAt(0).toUpperCase() + c.slice(1)),
          item: { "@id": cityHome(c).url } },
        {
          "@type": "ListItem",
          position: 3,
          name: "Treatments",
          item: { "@id": treatmentsInCity(c).url } },
        ...(t.departmentId?.name ? [{
          "@type": "ListItem" as const,
          position: 4,
          name: t.departmentId.name,
          item: { "@id": treatmentDepartment(c, dept).url } }] : []),
        {
          "@type": "ListItem",
          position: t.departmentId?.name ? 5 : 4,
          name: t.title,
          item: { "@id": treatmentProcedure(c, dept, this.slug).url } },
        {
          "@type": "ListItem",
          position: t.departmentId?.name ? 6 : 5,
          name: this.subtopicLabel,
          item: { "@id": subtopicUrl } },
      ] };

    this.seoService.setJsonLd(this.renderer, breadcrumbSchema, 'schema-breadcrumblist-page');

    // E-E-A-T: MedicalWebPage with actual reviewer if available
    const reviewIso = (t?.updatedAt ? new Date(t.updatedAt) : new Date()).toISOString();
    const reviewedBy: any = t.medicalReviewer?.name
      ? {
          "@type": "Physician",
          name: t.medicalReviewer.name,
          ...(t.medicalReviewer.qualification ? { description: t.medicalReviewer.qualification } : {}),
        }
      : {
          "@type": "Person",
          name: "Nectar Plus Medical Review Board",
          jobTitle: "Medical Content Reviewer",
          url: `${SITE_ORIGIN}/about-us/about`,
        };

    const medicalWebPage = {
      "@context": "https://schema.org",
      "@type": "MedicalWebPage",
      name: `${t.title} — ${this.subtopicLabel}`,
      url: subtopicUrl,
      about: { "@type": "MedicalProcedure", name: t.title },
      audience: { "@type": "MedicalAudience", audienceType: "Patient" },
      lastReviewed: reviewIso,
      reviewedBy,
    };
    this.seoService.setJsonLd(this.renderer, medicalWebPage, 'schema-medicalwebpage');

    // Subtopic-specific rich schemas
    if (this.subtopic === 'cost' && (t.costRange?.min || t.costRange?.max)) {
      const cityLabel = this.city
        ? this.city.charAt(0).toUpperCase() + this.city.slice(1)
        : 'India';
      const priceSchema = {
        "@context": "https://schema.org",
        "@type": "MedicalProcedure",
        name: `${t.title} Cost in ${cityLabel}`,
        url: subtopicUrl,
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: t.costRange?.currency || "INR",
          lowPrice: t.costRange?.min,
          highPrice: t.costRange?.max,
          offerCount: 1,
          seller: {
            "@type": "Organization",
            name: "NectarPlus Health",
            url: "https://nectarplus.health",
          },
          areaServed: cityLabel,
        },
      };
      this.seoService.setJsonLd(this.renderer, priceSchema, 'schema-subtopic-price');
    }

    if (this.subtopic === 'procedure' && t.procedureSteps) {
      const procedureSchema: any = {
        "@context": "https://schema.org",
        "@type": "MedicalProcedure",
        name: `${t.title} Procedure`,
        url: subtopicUrl,
        howPerformed: t.procedureSteps.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      };
      if (t.preparationSteps) {
        procedureSchema.preparation = t.preparationSteps.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      }
      this.seoService.setJsonLd(this.renderer, procedureSchema, 'schema-subtopic-procedure');
    }

    if (this.subtopic === 'risks' && t.risks) {
      const riskSchema = {
        "@context": "https://schema.org",
        "@type": "MedicalRiskFactor",
        name: `${t.title} Risks & Complications`,
        description: t.risks.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500),
        url: subtopicUrl,
      };
      this.seoService.setJsonLd(this.renderer, riskSchema, 'schema-subtopic-risk');
    }
  }

  sanitize(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html || "");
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

  get whatsappLink(): string {
    const cleanPhone = this.phoneNumber.replace(/[^0-9+]/g, '');
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(this.message)}`;
  }

  get parentLink(): any[] {
    return ["/", this.city || "delhi", "treatment", this.department, this.slug];
  }
}
