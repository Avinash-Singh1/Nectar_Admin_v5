import { Component, Input, Output, EventEmitter } from '@angular/core';
import { slug as slugify } from 'src/app/shared/utils/link-builder';
import { ToastrService } from 'ngx-toastr';

@Component({
  standalone: false,
  selector: 'app-treatment-hero',
  templateUrl: './treatment-hero.component.html',
  styleUrls: ['./treatment-hero.component.scss']
})
export class TreatmentHeroComponent {
  @Input() treatment: any;
  @Input() city: string = '';
  @Input() slug: string = '';
  @Input() department: string = '';
  @Input() whatsappLink: string = '';
  @Output() enquirySubmit = new EventEmitter<{ name: string; phone: string; city: string }>();

  enquiryForm = { name: '', phone: '', city: '' };
  formSubmitted = false;

  constructor(private toastr: ToastrService) {}

  get cityLabel(): string {
    if (!this.city) return '';
    return this.city
      .split('-')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  get breadcrumbs(): Array<{ label: string; link?: string[] }> {
    const c = this.city || 'delhi';
    const cLabel = c.charAt(0).toUpperCase() + c.slice(1).replace(/-/g, ' ');
    // Prefer the treatment's actual department slug (from API) over the URL param.
    const urlDeptSlug = this.treatment?.departmentId?.slug || this.department || '';
    const deptName = this.treatment?.departmentId?.name || '';
    const deptLabel = deptName || this.titleCaseSlug(urlDeptSlug);
    const crumbs: Array<{ label: string; link?: string[] }> = [
      { label: 'Home', link: ['/'] },
      { label: cLabel, link: ['/', c] },
      { label: 'Treatments', link: ['/', c, 'treatment'] },
    ];
    if (deptLabel && urlDeptSlug) {
      crumbs.push({ label: deptLabel, link: ['/', c, 'treatment', urlDeptSlug] });
    }
    crumbs.push({ label: this.treatment?.title || '' });
    return crumbs;
  }

  /** "general-surgery" → "General Surgery" */
  private titleCaseSlug(s: string): string {
    if (!s) return '';
    return s
      .split('-')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  submitEnquiry(): void {
    if (!this.enquiryForm.name || !this.enquiryForm.phone) return;
    const cleanPhone = this.enquiryForm.phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length !== 10) {
      this.toastr.error("Please enter a valid 10-digit mobile number.");
      return;
    }
    this.enquirySubmit.emit({ ...this.enquiryForm });
    this.formSubmitted = true;
  }
}
