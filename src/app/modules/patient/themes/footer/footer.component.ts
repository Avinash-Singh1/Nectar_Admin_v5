import { HttpClient } from "@angular/common/http";
import { Component, OnDestroy, OnInit, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router, NavigationEnd } from "@angular/router";
import { Subscription } from "rxjs";
import { EventService } from "src/app/services/event.service";

@Component({
  standalone: false,
  selector: "nectar-footer",
  templateUrl: "./footer.component.html",
  styleUrls: ["./footer.component.scss"],
})
export class FooterComponent implements OnInit, OnDestroy {
  constructor(
    private router: Router,
    private eventService: EventService,
    private http: HttpClient) {}

  footer: boolean = true;
  mode: string = "patient";
  newLogin = false;
  newRegister = false;
  eventService$: Subscription;
  routerEvents$: Subscription;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Accordion state for mobile footer sections */
  openAccordion: number | null = null;

  /** Newsletter email field */
  newsletterEmail = '';

  year = new Date().getFullYear();

  /** Consolidated footer link sections.
   *  Routes target city-prefixed SEO landing pages (Delhi as default) so
   *  every footer anchor passes equity to an indexable canonical URL.
   */
  footerSections: { title: string; data: { name: string; route: string; external?: boolean }[] }[] = [
    {
      title: 'Company',
      data: [
        { name: 'Find Doctors', route: '/delhi/doctors' },
        { name: 'Medicines', route: '/medicines' },
        { name: 'About Us', route: '/about-us/about' },
        { name: 'Contact Us', route: '/contact-us' },
        { name: 'Surgeries', route: '/delhi/treatment' },
        { name: 'Specialities', route: '/delhi/cardiologist' },
      ],
    },
    {
      title: 'For Patients',
      data: [
        { name: 'Search Doctors', route: '/delhi/doctors' },
        { name: 'Search Clinics', route: '/delhi/clinics' },
        { name: 'Search Hospitals', route: '/delhi/hospitals' },
      ],
    },
    {
      // P9 (Phase 15): every other section hardcoded `/delhi/...`, so all
      // city homepages other than Delhi received zero footer link equity.
      // Surface a curated set of top-tier cities so PageRank flows to each
      // canonical city landing page (and indirectly to its listings).
      title: 'Top Cities',
      data: [
        { name: 'Doctors in Delhi', route: '/delhi/doctors' },
        { name: 'Doctors in Mumbai', route: '/mumbai/doctors' },
        { name: 'Doctors in Bengaluru', route: '/bengaluru/doctors' },
        { name: 'Doctors in Hyderabad', route: '/hyderabad/doctors' },
        { name: 'Doctors in Chennai', route: '/chennai/doctors' },
        { name: 'Doctors in Kolkata', route: '/kolkata/doctors' },
        { name: 'Doctors in Pune', route: '/pune/doctors' },
        { name: 'Doctors in Ahmedabad', route: '/ahmedabad/doctors' },
      ],
    },
    {
      title: 'Top Hospitals',
      data: [
        { name: 'Hospitals in Delhi', route: '/delhi/hospitals' },
        { name: 'Hospitals in Mumbai', route: '/mumbai/hospitals' },
        { name: 'Hospitals in Bengaluru', route: '/bengaluru/hospitals' },
        { name: 'Hospitals in Hyderabad', route: '/hyderabad/hospitals' },
        { name: 'Hospitals in Chennai', route: '/chennai/hospitals' },
        { name: 'Hospitals in Kolkata', route: '/kolkata/hospitals' },
      ],
    },
    {
      title: 'For Providers',
      data: [
        { name: 'Doctor Login', route: 'https://doctor.nectarplus.health/', external: true },
        { name: 'Clinic Login', route: 'https://doctor.nectarplus.health/', external: true },
        { name: 'Hospital Login', route: 'https://doctor.nectarplus.health/', external: true },
      ],
    },
    {
      title: 'Legal',
      data: [
        { name: 'Privacy Policy', route: '/privacy-policy' },
        { name: 'Payment & Refund Policy', route: '/payment-refund-policy' },
        { name: 'Terms & Conditions', route: '/terms-conditions' },
      ],
    },
  ];

  /** Kept for backward compatibility */
  listing: any = this.footerSections;

  ngOnInit(): void {
    if (this.isBrowser) {
      this.routerEvents$ = this.router.events.subscribe(event => {
        if (event instanceof NavigationEnd) {
          this.checkRoute();
        }
      });
      this.getEvents();
    }
    this.checkRoute();
  }

  checkRoute(): void {
    const currentUrl = this.router.url;
    this.newLogin = false;
    this.newRegister = false;

    const data = currentUrl.split('/');
    this.mode = data[1] === 'register' ? 'register' : 'normal';
  }

  ngOnDestroy(): void {
    if (this.routerEvents$) {
      this.routerEvents$.unsubscribe();
    }
    if (this.eventService$) {
      this.eventService$.unsubscribe();
    }
  }

  getEvents() {
    this.eventService$ = this.eventService
      .getEvent("footer")
      .subscribe((res: string) => {
        if (res) {
          this.mode = res;
        }
      });
  }

  /** Toggle mobile accordion section */
  toggleAccordion(index: number): void {
    this.openAccordion = this.openAccordion === index ? null : index;
  }

  /** Handle newsletter subscription */
  subscribeNewsletter(event: Event): void {
    event.preventDefault();
    if (!this.newsletterEmail) return;
    // TODO: Connect to real newsletter API endpoint
    if (this.isBrowser) {
      alert('Thank you for subscribing!');
    }
    this.newsletterEmail = '';
  }

  scrollOnTop() {
    if (this.isBrowser) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    this.eventService.broadcastEvent("reset-header", true);
  }

  redirection(data: any) {
    if (data?.name === "Blog") {
      if (this.isBrowser) {
        window.open("https://blog.nectarplus.health/", "_blank");
      }
    } else if (data?.route) {
      this.router.navigate([data?.route]);
      this.scrollOnTop();
    }
  }

  syncSitemap() {
    if (!this.isBrowser) return;
    this.http.get('/sync-sitemap').subscribe({
      next: (res) => alert('✅ Sitemap synced successfully'),
      error: (err) => alert('❌ Failed to sync sitemap'),
    });
  }

  trackByIndex(index: number): number {
    return index;
  }
}
