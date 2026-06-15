import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { ApiService } from "src/app/services/api.service";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import { Observable } from "rxjs";

@Injectable({ providedIn: "root" })
export class PatientPaymentsService {
  constructor(private api: ApiService, private http: HttpClient) {}

  getHistory(params: any): Observable<any> {
    return this.api.get(API_ENDPOINTS.patient.paymentHistory, params);
  }

  getSummary(params: any): Observable<any> {
    return this.api.get(API_ENDPOINTS.patient.paymentSummary, params);
  }

  getDetail(id: string): Observable<any> {
    return this.api.get(API_ENDPOINTS.patient.paymentDetail + id, {});
  }

  /** Download the receipt PDF as a Blob and trigger browser save. */
  downloadReceipt(id: string): void {
    const url = API_ENDPOINTS.patient.paymentReceipt + id + "/receipt";
    this.http.get(url, { responseType: "blob" }).subscribe((blob: Blob) => {
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `receipt-${id.slice(-10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(objectUrl);
    });
  }

  static rupees(paise: number | null | undefined): string {
    if (!paise || paise <= 0) return "₹0";
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(paise / 100);
  }
}
