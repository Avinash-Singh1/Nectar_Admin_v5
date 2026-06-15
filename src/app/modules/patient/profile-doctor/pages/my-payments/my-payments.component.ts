import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CommonModule, DatePipe, NgForOf, NgIf } from '@angular/common';
import { PatientPaymentsService } from '../../../services/patient-payments.service';
import { Router } from '@angular/router';

@Component({
  selector: 'nectar-my-payments',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, NgIf, NgForOf, DatePipe],
  templateUrl: './my-payments.component.html',
  styleUrls: ['./my-payments.component.scss']
})
export class MyPaymentsComponent implements OnInit {
  filterForm: FormGroup;
  rows: any[] = [];
  total = 0;
  pages = 0;
  page = 1;
  limit = 10;
  loading = false;
  summary: any = null;
  statusOptions = [
    { label: 'All', value: '' },
    { label: 'Paid', value: 'paid' },
    { label: 'Refund Pending', value: 'refund_pending' },
    { label: 'Refunded', value: 'refunded' },
    { label: 'Refund Failed', value: 'refund_failed' },
    { label: 'Failed', value: 'failed' }
  ];

  constructor(
    private fb: FormBuilder,
    private payments: PatientPaymentsService,
    private router: Router
  ) {
    this.filterForm = this.fb.group({
      status: [''],
      from: [''],
      to: ['']
    });
  }

  ngOnInit() {
    this.getListing();
    this.loadSummary();
  }

  getListing(page = 1) {
    this.loading = true;
    this.page = page;
    const { status, from, to } = this.filterForm.value;
    const payload: any = {
      page,
      limit: this.limit
    };
    if (status) payload.status = status;
    if (from) payload.from = from;
    if (to) payload.to = to;
    this.payments.getHistory(payload).subscribe(res => {
      this.rows = res?.result?.rows || [];
      this.total = res?.result?.total || 0;
      this.pages = res?.result?.pages || 0;
      this.loading = false;
    }, _ => this.loading = false);
  }

  loadSummary() {
    this.payments.getSummary({}).subscribe(res => {
      this.summary = res?.result?.totals || null;
    });
  }

  rupees(paise: number) {
    return PatientPaymentsService.rupees(paise);
  }

  viewDetail(row: any) {
    this.router.navigate(['/profile/payments', row._id]);
  }

  downloadReceipt(row: any, event?: Event) {
    if (event) { event.stopPropagation(); }
    if (!row?._id) return;
    if (!['paid', 'refund_pending', 'refunded', 'refund_failed'].includes(row.status)) return;
    this.payments.downloadReceipt(row._id);
  }
}
