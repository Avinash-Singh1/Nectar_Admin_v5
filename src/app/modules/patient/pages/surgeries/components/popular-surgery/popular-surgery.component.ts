import { Component, Inject, inject, OnDestroy, OnInit, PLATFORM_ID, DOCUMENT, Renderer2 } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { NgDialogAnimationService } from "ng-dialog-animation";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import { ApiService } from "src/app/services/api.service";
import { InputValidationService } from "src/app/services/input-validation.service";
import { DepartSurgeryComponent } from "../depart-surgery/depart-surgery.component";
import { ActivatedRoute, Router } from "@angular/router";
import { environment } from "src/environments/environment";
import { EnquiryComponent } from "../enquiry/enquiry.component";
import { MatBottomSheet } from "@angular/material/bottom-sheet";
import { EventService } from "src/app/services/event.service";
import { Subject, debounceTime, fromEvent, takeUntil } from "rxjs";
import { MobileDepartSugeryComponent } from "../mobile-depart-sugery/mobile-depart-sugery.component";
import { Title, Meta } from "@angular/platform-browser";
import { SeoService } from "src/app/services/seo.service";
import { NoopScrollStrategy } from "@angular/cdk/overlay";

import { CommonService } from "src/app/services/common.service";
import { departmentqustions } from "./questiondepartment";
import {
  SITE_ORIGIN,
  cityHome,
  treatmentsInCity,
} from "src/app/shared/utils/link-builder";

@Component({
  standalone: false,
  selector: "nectar-popular-surgery",
  templateUrl: "./popular-surgery.component.html",
  styleUrls: ["./popular-surgery.component.scss"],
})
export class PopularSurgeryComponent implements OnInit, OnDestroy {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  constructor(
    private ngdialog: NgDialogAnimationService,
    private apiService: ApiService,
    public cValidator: InputValidationService,
    private router: Router,
    private route: ActivatedRoute,
    private bottomSheet: MatBottomSheet,
    private eventService: EventService,
    private title: Title,
    private seoService: SeoService,
    private renderer: Renderer2,
    @Inject(DOCUMENT) public document: any,
    private commonService: CommonService) { }
  private destroy$ = new Subject<void>();
  city: string = '';
  deviceWidth: any;
  payload: any = {
    page: 1,
    size: 14,
    sort: "title",
    sortOrder: "ASC",
  };
  ngOnInit(): void {
    this.city = this.route.snapshot.paramMap.get('city') || this.route.parent?.snapshot.paramMap.get('city') || '';
    this.settingTitleAndTags();
    this.setBreadcrumbSchema();
    this.deviceWidth = this.commonService.gettingWinowWidth();
    this.payload.size = this.deviceWidth > 767 ? 14 : 10;
    this.getListing();
    this.getDepartments();
    this.initScrollListener();
  }

  /** City label for breadcrumb, e.g. "delhi" → "Delhi", "new-delhi" → "New Delhi". */
  get cityLabel(): string {
    const c = this.city || 'delhi';
    return c.split('-').filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  /** Visual breadcrumb trail: Home → {City} → Treatments. */
  get breadcrumbs(): Array<{ label: string; link?: string[] }> {
    const c = this.city || 'delhi';
    return [
      { label: 'Home', link: ['/'] },
      { label: this.cityLabel, link: ['/', c] },
      { label: 'Treatments' },
    ];
  }

  /** Emit BreadcrumbList JSON-LD (Home → City → Treatments) matching page canonical. */
  setBreadcrumbSchema(): void {
    const c = this.city || 'delhi';
    const origin = SITE_ORIGIN;
    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: { "@id": `${origin}/` } },
        { "@type": "ListItem", position: 2, name: this.cityLabel, item: { "@id": `${origin}${cityHome(c).url}` } },
        { "@type": "ListItem", position: 3, name: "Treatments", item: { "@id": `${origin}${treatmentsInCity(c).url}` } },
      ],
    };
    this.seoService.setJsonLd(this.renderer, breadcrumbSchema, 'schema-breadcrumblist-page');
  }

  settingTitleAndTags() {
    //setting title and description
    this.title.setTitle(
      "Surgical Procedures at Nectar Home - Discover In-depth Information on Surgeries"
    );
    this.seoService.updateTags([
      {
        name: "description",
        content:
          "Explore surgical procedures, costs, recovery timelines, and top surgeons across India at NectarPlus Health. Make informed decisions for your care.",
      },
      {
        property: "og:title",
        content:
          "Surgical Procedures at Nectar Home - Discover In-depth Information on Surgeries",
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:url",
        content: this.seoService.getCurrentCanonicalUrl(),
      },
      {
        property: "og:image",
        content:
          "https://nectarplus.health/assets/images/svg/nectarLogo.png",
      },
      {
        property: "og:description",
        content:
          "Explore surgical procedures, costs, recovery timelines, and top surgeons across India at NectarPlus Health. Make informed decisions for your care.",
      },
      {
        property: "og:image:alt",
        content: "A photo of a doctor performing surgery.",
      },
      {
        property: "og:image:width",
        content: "1200",
      },
      {
        property: "og:image:height",
        content: "628",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
      {
        name: "twitter:site",
        content: '@nectarhealth_IN',
      },
      {
        name: "twitter:title",
        content:
          "Surgical Procedures at Nectar Home - Discover In-depth Information on Surgeries",
      },
      {
        name: "twitter:description",
        content:
          "Explore surgical procedures, costs, recovery timelines, and top surgeons across India at NectarPlus Health. Make informed decisions for your care.",
      },
      {
        name: "twitter:image",
        content:
          "https://nectarplus.health/assets/images/svg/nectarLogo.png",
      },
    ]);
  }

  data: any;
  publishedTreatments: any[] = [];
  popular_sergury:any;
  viewMoreDepart: boolean = false;
  treatments: any = [
    { name: "dental", id: 1 },
    { name: "dental", id: 1 },
    { name: "dental", id: 1 },
  ];

  surgeryCount: number;
  getListing() {
    this.apiService
      .get(API_ENDPOINTS.patient.getSurgeryList, this.payload)
      .subscribe((res: any) => {
        this.surgeryCount = res?.result?.count;
        this.popular_sergury= res?.result?.data;
        const allData = res?.result?.data || [];
        this.publishedTreatments = allData.filter((s: any) => s.isPublished);
        if (this.payload.size) {
          this.data = allData.slice(0, this.payload.size);
        } else {
          this.data = allData;
        }
      });
  }
  seeMore(value: boolean) {
    if (value) {
      delete this.payload.size;
      this.getListing();
    } else {
      this.payload.size = this.deviceWidth > 767 ? 14 : 10;
      this.getListing();
    }
  }

  openDialog(value: any) {
    if (value?.countOfSurgery < 1) {
      return;
    }
    if (this.deviceWidth > 767) {
      this.ngdialog.open(DepartSurgeryComponent, {
        panelClass: "ViewSurgeryAilments",
        data: {
          id: value?._id,          city: this.city,          deptSlug: value?.slug,        },
        scrollStrategy: new NoopScrollStrategy(),
      });
    } else {
      this.bottomSheet.open(MobileDepartSugeryComponent, {
        data: { id: value?._id, name: value?.name, city: this.city, deptSlug: value?.slug },
      });
    }
  }

  // openDepartmentPage(value: any) {
  //   if (value?.countOfSurgery < 1) {
  //     return;
  //   }
  //   this.router.navigate([`surgeries/department/${value?._id}`]);
  //   localStorage.setItem('departmentName', value?.name); // Use a default value if name is undefined
  //   const departmentName = value?.name || 'Default Department Name';
  //   localStorage.setItem('departmentName', departmentName);
  //   const filteredQuestions = departmentqustions.filter(question => question.name === value?.name);

  //   localStorage.setItem('filteredDepartmentQuestions', JSON.stringify(filteredQuestions));
  // }

  departments: any = [];
  tempDeparts: any = [];
  getDepartments() {
    this.apiService
      .get(API_ENDPOINTS.patient.getDepartments, {})
      .subscribe((res: any) => {
        this.departments = res?.result;

        this.tempDeparts =
          this.deviceWidth > 767
            ? JSON.parse(JSON.stringify(this.departments))
            : this.departments.slice(0, 6);

      });
  }

  viewMoreD() {
    this.viewMoreDepart = !this.viewMoreDepart;
    if (this.viewMoreDepart) {
      this.tempDeparts = JSON.parse(JSON.stringify(this.departments));
    } else {
      this.tempDeparts = this.departments.slice(0, 6);
    }
  }

  viewSurgery(data: any) {
    this.router.navigate(['/', this.city || 'delhi', 'treatment', data?.departmentId?.slug || 'general-surgery', data?.slug]);
  }

  formatName(value: any, maxLength: number) {
    if (value.length > maxLength) {
      return value.slice(0, maxLength) + "...";
    }
    return value;
  }
  phoneNumber = environment.mobile;
  message: any =
    "Hi Nectar+ Health, I'm interested in learning more about the treatment/surgery. Can you provide me with some more information?";

  get whatsappLink(): string {
    const cleanPhone = this.phoneNumber.replace(/[^0-9+]/g, '');
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(this.message)}`;
  }

  openBottomSheet() {
    this.bottomSheet.open(EnquiryComponent, {});
    this.eventService.broadcastEvent("remove-margin", true);
  }
  scrollTop: any;

  initScrollListener() {
    if (!this.isBrowser) return;
    fromEvent(window, "scroll").pipe(
      debounceTime(100),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      const scrollTop =
        window.scrollY ||
        this.document.documentElement.scrollTop ||
        this.document.body.scrollTop ||
        0;

      this.scrollTop = scrollTop;
      if (this.deviceWidth < 767 && this.scrollTop > 100) {
        this.eventService.broadcastEvent("remove-header-mobile", true);
      } else {
        this.eventService.broadcastEvent("remove-header-mobile", false);
      }
    });
  }

  scrollToTop() {
    if (!this.isBrowser) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.eventService.broadcastEvent("remove-header-mobile", false);
  }
}
