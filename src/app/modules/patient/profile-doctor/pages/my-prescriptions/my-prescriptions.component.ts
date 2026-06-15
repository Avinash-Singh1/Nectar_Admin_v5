import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { PatientPrescriptionsService } from '../../../services/patient-prescriptions.service';

@Component({
  selector: 'nectar-my-prescriptions',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './my-prescriptions.component.html',
  styleUrls: ['./my-prescriptions.component.scss']
})
export class MyPrescriptionsComponent implements OnInit {
  prescriptions: any[] = [];
  loading = true;
  total = 0;
  page = 1;
  pages = 0;
  size = 10;

  // Detail modal
  selectedPrescription: any = null;
  detailLoading = false;

  constructor(private prescriptionService: PatientPrescriptionsService) {}

  ngOnInit(): void {
    this.loadList();
  }

  loadList(page = 1): void {
    this.loading = true;
    this.page = page;
    this.prescriptionService.getList({ page, size: this.size }).subscribe({
      next: (res: any) => {
        const data = res?.result?.data || res?.result || {};
        this.prescriptions = data.prescriptions || [];
        this.total = data.count || 0;
        this.pages = data.pages || 0;
        this.loading = false;
      },
      error: () => {
        this.prescriptions = [];
        this.loading = false;
      }
    });
  }

  viewDetail(item: any): void {
    this.detailLoading = true;
    this.selectedPrescription = null;
    const id = item._id;
    this.prescriptionService.getById(id).subscribe({
      next: (res: any) => {
        this.selectedPrescription = res?.result?.data || res?.result || null;
        this.detailLoading = false;
      },
      error: () => {
        this.detailLoading = false;
      }
    });
  }

  closeDetail(): void {
    this.selectedPrescription = null;
  }

  getDoctorName(item: any): string {
    return item?.doctorId?.userId?.fullName || '—';
  }

  getSpecialization(item: any): string {
    const specs = item?.doctorId?.specialization;
    if (Array.isArray(specs) && specs.length > 0) {
      return specs.map((s: any) => s.name).join(', ');
    }
    return '—';
  }

  printPrescription(): void {
    window.print();
  }
}
