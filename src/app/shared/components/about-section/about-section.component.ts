import { Component, EventEmitter, Input, OnInit, Output, SimpleChanges, inject, PLATFORM_ID } from '@angular/core';
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import { ApiService } from "src/app/services/api.service";
import { EventService } from "src/app/services/event.service";
import { FormatTimeService } from "src/app/services/format-time.service";
import { GoogleMapsService } from "src/app/services/google-maps.service";
import { ClinicappointmentComponent } from "../clinicappointment/clinicappointment.component";
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { ImageViewModalComponent } from "../../image-view-modal/image-view-modal.component";
import { BottomSheetClinicVisitComponent } from "../bottom-sheet-clinic-visit/bottom-sheet-clinic-visit.component";
import { serviceInCity, specializationInCity } from "src/app/shared/utils/link-builder";
import { MatBottomSheet } from "@angular/material/bottom-sheet";
import { NoopScrollStrategy } from "@angular/cdk/overlay";
import { CommonService } from "src/app/services/common.service";
import { LocalStorageService } from "src/app/services/storage.service";

@Component({
  standalone: false,
  selector: "nectar-about-section",
  templateUrl: "./about-section.component.html",
  styleUrls: ["./about-section.component.scss"],
})
export class AboutSectionComponent implements OnInit {
  private isBrowser: boolean;
  constructor(
    private apiService: ApiService,
    private eventService: EventService,
    private router: Router,
    private formatTime: FormatTimeService,
    public gService: GoogleMapsService,
    private dialog: MatDialog,
    private datePipe: DatePipe,
    private _bottomSheet: MatBottomSheet,
    private commonService: CommonService,
    private localStorage: LocalStorageService
  ) {
    this.isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    // browser-safe: returns UA-based width (375/768/1440) during initial render,
    // window.innerWidth in browser — so initial render and hydration agree.
    this.deviceWidth = this.commonService.gettingWinowWidth();
  }
  @Input() id: any;
  @Input() city: any;
  @Input() doctorDetail: any;
  /**
   * Set to true when the host page (e.g. doctor-details) already renders an
   * inline `<nectar-clinicappointment>` sidebar on desktop. In that case the
   * desktop "Book Appointment" button must NOT open a duplicate MatDialog —
   * it should only emit `backdrop` so the parent can highlight/scroll to the
   * already-rendered sidebar. On mobile/tablet (<=1024px) the dialog still
   * opens because there is no sidebar.
   */
  @Input() inlineSidebar: boolean = false;
  isExpanded: boolean = false; // Tracks the current state of expansion.
  @Output() establishEvent = new EventEmitter<string>();
  stateList: any;
  @Output() backdrop = new EventEmitter();
  deviceWidth: number;
  openPanel: string | null = null;

  togglePanel(panel: string): void {
    this.openPanel = this.openPanel === panel ? null : panel;
  }

  get isMobileView(): boolean {
    return this.deviceWidth < 768;
  }

  ngOnInit(): void {
    this.getState();
  }
  aboutData: any;

  getState() {
    this.apiService.get(API_ENDPOINTS.MASTER.state, {}).subscribe({
      next: (res) => {
        this.stateList = res.result.data;
      },
      error: (error: any) => {
        this.stateList = [];
      },
    });
  }


  ngOnChanges(changes: SimpleChanges): void {
    if (changes["doctorDetail"] && this.doctorDetail) {
      this.processDoctorData();
    }
  }

//   processDoctorData() {
//     this.aboutData = { ...this.doctorDetail };
//     this.aboutData?.establishmentmaster.forEach((element: any) => {
//       let days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
//       if (element.establishmenttiming[0]) {
//         Object.keys(element.establishmenttiming[0]).forEach((key) => {
//           if (!days.includes(key)) delete element.establishmenttiming[0][key];
//         });
//       }
//       element.establishmenttiming = element.establishmenttiming[0];
//       // Assuming you have a dateTimeConversion utility function
//       element.establishmenttiming = this.formatTime.dateTimeConversion(
//         element.establishmenttiming
//       );

//       this.establishEvent.emit(this.aboutData.establishmentmaster[0].name)
//     });

//  }

processDoctorData() {
  this.aboutData = JSON.parse(JSON.stringify(this.doctorDetail)); // deep copy

  this.aboutData.establishmentmaster.forEach((element: any) => {
    let days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

    if (Array.isArray(element.establishmenttiming) && element.establishmenttiming[0]) {
      let timingObj = element.establishmenttiming[0];

      Object.keys(timingObj).forEach((key) => {
        if (!days.includes(key)) delete timingObj[key];
      });

      const formattedTiming = this.formatTime.dateTimeConversion(timingObj);

      // 🔥 wrap back into array so *ngFor works
      element.establishmenttiming = Object.values(formattedTiming);
    }
  });

  this.establishEvent.emit(this.aboutData.establishmentmaster[0].name);
}

  getAbout() {

    if (!this.id) return;

    this.apiService
      .get(`${API_ENDPOINTS.patient.doctorDetail}`, {
        doctorId: this.id,
      })
      .subscribe((res: any) => {
        this.aboutData = res?.result[0];
        this.aboutData?.establishmentmaster.forEach((element: any) => {
          let days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
          if (element.establishmenttiming[0]) {
            Object.keys(element.establishmenttiming[0]).forEach((key) => {
              if (!days.includes(key))
                delete element.establishmenttiming[0][key];
            });
          }
          element.establishmenttiming = element.establishmenttiming[0];
          element.establishmenttiming = this.formatTime.dateTimeConversion(
            element.establishmenttiming
          );
        });

      });
  }

  bookAppoint(item: any) {
    // Blur active element to prevent aria-hidden conflict when CDK overlay opens
    if (this.isBrowser && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    // Keep emitting the events so any parent sidebar/widget that listens
    // (e.g. the doctor-details right column) still receives the data.
    this.backdrop.emit(item);
    this.eventService.broadcastEvent("hospital-data", item);

    const isDesktop = this.deviceWidth > 1024;

    // When the host page already renders an inline appointment sidebar on
    // desktop (doctor-details), do NOT open the dialog — that would duplicate
    // the widget and produce a popup on top of the sidebar.
    if (isDesktop && this.inlineSidebar) {
      return;
    }

    const date = this.datePipe.transform(new Date(), "EEE, d MMM");
    this.dialog.open(ClinicappointmentComponent, {
      width: isDesktop ? "560px" : "490px",
      maxWidth: isDesktop ? "560px" : "95vw",
      panelClass: "yespost",
      data: {
        date,
        id: this.id,
        establishmentId: item?._id,
      },
      autoFocus: false,
    });
  }

  viewHospital(data: any) {
    if(data.consultationFees!=-1){
      const cityStr = data?.address?.city || this.city || 'delhi';
      const city = cityStr.split(" ").join("-").toLowerCase();
      this.router.navigate([`${city}/hospital/${data?.profileSlug}`]);
    }

  }

  getCity(item: any): string {
    const cityStr = item?.address?.city || this.city || 'delhi';
    return cityStr.split(" ").join("-").toLowerCase();
  }

  viewImage(images: any[], index: number) {
    if (this.isBrowser && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const urls = images.map((img: any) => img?.url).filter(Boolean);
    this.dialog.open(ImageViewModalComponent, {
      data: { images: urls, index },
      autoFocus: false,
      scrollStrategy: new NoopScrollStrategy(),
    });
  }

  openBottomSheet(data: any = {}) {
    // Blur active element to prevent aria-hidden conflict when CDK overlay opens
    if (this.isBrowser && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this._bottomSheet.open(BottomSheetClinicVisitComponent, {
      data: {
        newsId: this.id,
        establishmentIds: data?._id,
      },
    });
    this.eventService.broadcastEvent("hospital-data", data);
  }

  openGoogleMaps(item: any): void {

    if(item?.location?.coordinates?.[1]== 28.6448 && item?.location?.coordinates?.[0]== 77.216721)
    {
      const address = `${item?.address?.landmark} ${item?.address?.locality}, ${item?.address?.city}, ${this.getStateName(item?.address?.state)} ${item?.address?.pincode}`;

      const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

      if (this.isBrowser) {
        window.open(googleMapsUrl, '_blank');
      }
    }
    else{
      this.gService.redirectToGoogleMaps(
        item?.location?.coordinates?.[1] ,
        item?.location?.coordinates?.[0]
      )
    }
  }

  getStateName(stateId: string): string {
    if (!stateId) return '';
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(stateId);
    if (!isObjectId) {
      return stateId;
    }
    if (!this.stateList) return 'Unknown State';
    const state = this.stateList.find((s: { _id: string; name: string }) => s._id === stateId);
    return state ? state.name : 'Unknown State'; // Fallback if state not found
  }
  navigateToSearch(routeName: string) {
    const city = this.commonService.replaceSpaceWithHyphen(this.aboutData?.establishmentmaster?.[0]?.address?.city);
    this.router.navigate([city + '/doctors-for-' + routeName]);
  }
  toggleReadMore(): void {
    this.isExpanded = !this.isExpanded;
  }
  get cityName(): string {
    return this.commonService.replaceSpaceWithHyphen(this.aboutData?.establishmentmaster?.[0]?.address?.city);
  }

  formatName(name: string): string {
    if (!name) return '';
    return name.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase().replace(/-$/, '');
  }

  /**
   * Canonical service URL for the about-doctor "Services" accordion.
   * Always emits `/{city}/doctors-for-{service}` to match the
   * service-search route used elsewhere in the app.
   */
  serviceLink(serviceName?: string): any[] {
    return serviceInCity(this.city, serviceName).segments;
  }

  /**
   * Canonical specialization URL. Uses `citySlug` under the hood so
   * city aliases (e.g. `bangalore`) are normalised to their canonical
   * slug (`bengaluru`).
   */
  specializationLink(specSlug?: string): any[] {
    return specializationInCity(this.cityName, specSlug).segments;
  }

  trackByName(index: number, item: any): string { return item?.name || index; }
  trackByIndex(index: number): number { return index; }

  /**
   * Format the About text to preserve paragraph breaks.
   * Handles both newline-separated text and single-block text from Gemini.
   */
  formatAboutText(text: string | undefined | null): string {
    if (!text) return '';

    // Split by double newlines (paragraph breaks)
    let paragraphs = text
      .split(/\n\n+/)
      .map(para => para.trim())
      .filter(para => para.length > 0);

    // If no double newlines, try single newlines
    if (paragraphs.length <= 1) {
      const singleLineParagraphs = text
        .split(/\n+/)
        .map(para => para.trim())
        .filter(para => para.length > 0);

      if (singleLineParagraphs.length > 1) {
        paragraphs = singleLineParagraphs;
      }
    }

    // If still a single block (no newlines at all), try splitting by sentences
    // for very long text (Gemini sometimes returns ~250 words as one block)
    if (paragraphs.length === 1 && text.length > 400) {
      // Split into roughly equal paragraphs at sentence boundaries
      const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
      if (sentences.length >= 4) {
        const mid = Math.ceil(sentences.length / 2);
        paragraphs = [
          sentences.slice(0, mid).join(' ').trim(),
          sentences.slice(mid).join(' ').trim()
        ].filter(p => p.length > 0);
      }
    }

    return paragraphs.map(p => `<p>${p}</p>`).join('');
  }
}
