import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { PatientPaymentsService } from '../../../services/patient-payments.service';

@Component({
  selector: 'nectar-payment-detail',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './payment-detail.component.html',
  styleUrls: ['./payment-detail.component.scss']
})
export class PaymentDetailComponent implements OnInit {
  payment: any = null;
  appointment: any = null;
  loading = true;
  error = '';
  paymentId = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private payments: PatientPaymentsService
  ) {}

  ngOnInit(): void {
    this.paymentId = this.route.snapshot.params['id'] || '';
    if (!this.paymentId) {
      this.router.navigate(['/profile/payments']);
      return;
    }
    this.loadDetail();
  }

  loadDetail(): void {
    this.loading = true;
    this.payments.getDetail(this.paymentId).subscribe({
      next: (res: any) => {
        this.payment = res?.result?.payment || null;
        this.appointment = res?.result?.appointment || null;
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load payment details.';
        this.loading = false;
      }
    });
  }

  rupees(paise: number): string {
    return PatientPaymentsService.rupees(paise);
  }

  get statusLabel(): string {
    const s = this.payment?.status;
    const map: Record<string, string> = {
      paid: 'Paid',
      created: 'Pending',
      failed: 'Failed',
      refund_pending: 'Refund Processing',
      refunded: 'Refunded',
      refund_failed: 'Refund Failed'
    };
    return map[s] || (s || 'Unknown');
  }

  get statusClass(): string {
    const s = this.payment?.status;
    if (s === 'paid') return 'pd-badge--paid';
    if (s === 'refunded' || s === 'refund_pending') return 'pd-badge--refund';
    if (s === 'failed' || s === 'refund_failed') return 'pd-badge--failed';
    return 'pd-badge--pending';
  }

  get appointmentStatusLabel(): string {
    const s = this.appointment?.status;
    const map: Record<number, string> = { 0: 'Booked', 1: 'Completed', '-1': 'Cancelled', '-2': 'Rescheduled' };
    return map[s] ?? 'Unknown';
  }

  get consultationTypeLabel(): string {
    const t = this.appointment?.consultationType || this.payment?.bookingDraft?.consultationType;
    if (t === 'video') return 'Video Consultation';
    if (t === 'in-clinic') return 'In-Clinic Visit';
    return t || '—';
  }

  get slotLabel(): string {
    const s = this.appointment?.slot || this.payment?.bookingDraft?.slot;
    const map: Record<number, string> = { 1: 'Morning', 2: 'Afternoon', 3: 'Evening' };
    return map[s] || '—';
  }

  downloadReceipt(): void {
    if (!this.paymentId) return;
    if (!['paid', 'refund_pending', 'refunded', 'refund_failed'].includes(this.payment?.status)) return;
    this.payments.downloadReceipt(this.paymentId);
  }

  goBack(): void {
    this.router.navigate(['/profile/payments']);
  }
}
