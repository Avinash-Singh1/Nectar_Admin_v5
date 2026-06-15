import { Component, Input, OnChanges, SimpleChanges, OnInit, inject, PLATFORM_ID } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { ApiService } from "src/app/services/api.service";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import { FormatTimeService } from "src/app/services/format-time.service";
import { GoogleMapsService } from "src/app/services/google-maps.service";
import { ImageViewModalComponent } from "../../image-view-modal/image-view-modal.component";
import { MatDialog } from "@angular/material/dialog";
import { NoopScrollStrategy } from "@angular/cdk/overlay";

@Component({
  standalone: false,
  selector: "nectar-doctor-about-section",
  templateUrl: "./doctor-about-section.component.html",
  styleUrls: ["./doctor-about-section.component.scss"],
})
export class DoctorAboutSectionComponent implements OnInit, OnChanges {
  @Input() id: any;
  @Input() hospitalData: any;
  isExpanded: boolean = false;
  data: any;
  isvideo: any;
  galleryOffset = 0;
  galleryPageSize = 4;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  stateList: any[] = [];
  originalAddress: any;

  get visibleImages(): any[] {
    if (!this.data?.images) return [];
    return this.data.images.slice(this.galleryOffset, this.galleryOffset + this.galleryPageSize);
  }

  constructor(
    private formatTimeService: FormatTimeService,
    public gService: GoogleMapsService,
    private dialog: MatDialog,
    private apiService: ApiService,
  ) {}

  ngOnInit(): void {
    this.getState();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['hospitalData'] && this.hospitalData) {
      this.processData(JSON.parse(JSON.stringify(this.hospitalData)));
    }
  }

  private processData(raw: any) {
    this.data = raw;
    this.isvideo = this.data?.name;

    // Format address into multi-line string
    if (this.data?.address && typeof this.data.address === 'object') {
      this.originalAddress = { ...this.data.address };
      const addr = this.data.address;
      const lines: string[] = [];
      if (addr.landmark) lines.push(addr.landmark);
      if (addr.locality) lines.push(addr.locality);
      const cityParts: string[] = [];
      if (addr.city) cityParts.push(addr.city);
      if (addr.state && addr.state.toLowerCase() !== addr.city?.toLowerCase()) cityParts.push(addr.state);
      if (addr.pincode) cityParts.push(addr.pincode);
      if (cityParts.length) lines.push(cityParts.join(', '));
      this.data.address = lines.join('\n');
    }

    // Ensure about is an array before using map
    if (Array.isArray(this.data?.about)) {
      this.isExpanded = this.data.about.map(() => false);
    }

    // Process timing
    if (this.data?.establishmentTiming) {
      const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
      Object.keys(this.data.establishmentTiming).forEach((key) => {
        if (!days.includes(key)) delete this.data.establishmentTiming[key];
      });
      this.data.establishmentTiming = this.formatTimeService.dateTimeConversion(
        this.data.establishmentTiming
      );
    }
  }

  viewImage(index: number) {
    const urls = (this.data?.images || []).map((img: any) => img?.url).filter(Boolean);
    this.dialog.open(ImageViewModalComponent, {
      data: { images: urls, index },
      autoFocus: false,
      scrollStrategy: new NoopScrollStrategy(),
    });
  }

  galleryPrev() {
    this.galleryOffset = Math.max(0, this.galleryOffset - this.galleryPageSize);
  }

  galleryNext() {
    if (this.data?.images && this.galleryOffset + this.galleryPageSize < this.data.images.length) {
      this.galleryOffset += this.galleryPageSize;
    }
  }

  toggleReadMore(): void {
    this.isExpanded = !this.isExpanded;
  }

  /**
   * Format the About text to preserve paragraph breaks.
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

    // If still a single block, try splitting at sentence boundaries for long text
    if (paragraphs.length === 1 && text.length > 400) {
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

  openGoogleMaps(item: any): void {
    const lat = item?.location?.coordinates?.[1];
    const lng = item?.location?.coordinates?.[0];

    if (lat === 28.6448 && lng === 77.216721) {
      let addressStr = '';
      if (this.originalAddress) {
        const addr = this.originalAddress;
        const stateName = this.getStateName(addr?.state);
        const parts: string[] = [];
        if (addr.landmark) parts.push(addr.landmark);
        if (addr.locality) parts.push(addr.locality);
        if (addr.city) parts.push(addr.city);
        if (stateName) parts.push(stateName);
        if (addr.pincode) parts.push(addr.pincode);
        addressStr = parts.join(', ');
      } else if (typeof item?.address === 'string') {
        addressStr = item.address;
      }
      const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressStr)}`;
      if (this.isBrowser) {
        window.open(googleMapsUrl, '_blank');
      }
    } else {
      this.gService.redirectToGoogleMaps(lat, lng);
    }
  }
}
