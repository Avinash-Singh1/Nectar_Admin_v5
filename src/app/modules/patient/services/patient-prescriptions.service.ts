import { Injectable } from "@angular/core";
import { ApiService } from "src/app/services/api.service";
import { environment } from "src/environments/environment";
import { Observable } from "rxjs";

@Injectable({ providedIn: "root" })
export class PatientPrescriptionsService {
  private readonly BASE = `${environment.baseUrl}v1/prescription`;

  constructor(private api: ApiService) {}

  getList(params: { page?: number; size?: number } = {}): Observable<any> {
    return this.api.get(`${this.BASE}/my-prescriptions`, params);
  }

  getById(id: string): Observable<any> {
    return this.api.get(`${this.BASE}/my-prescriptions/${id}`, {});
  }
}
