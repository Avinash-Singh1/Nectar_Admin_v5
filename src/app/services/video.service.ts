// src/app/services/video.service.ts
//
// Patient-side bridge to the Doctor_V21 video consultation API on :3000.
// Reuses the chat-bridge JWT (already minted by ChatService) so the patient
// never has to log in again.

import { HttpClient, HttpHeaders } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { Observable, switchMap } from "rxjs";
import { ChatService } from "./chat.service";
import { environment } from "src/environments/environment";

const VIDEO_API = `${environment.chatApiUrl}/api/v1`;

export interface VideoLinkResult {
  appointmentId: string;
  meetingUrl: string;
  provider: string;
  scheduledAt: string;
  startedAt: string | null;
  endedAt: string | null;
  status: number;
}

export interface VideoLinkResponse {
  success: boolean;
  message?: string;
  result: VideoLinkResult & { needsGoogleConnect?: boolean };
}

@Injectable({ providedIn: "root" })
export class VideoService {
  private http = inject(HttpClient);
  private chat = inject(ChatService);

  /** Reuse the chat bridge token for video API calls (same Doctor_V21 backend). */
  private withToken<T>(fn: (h: HttpHeaders) => Observable<T>): Observable<T> {
    return this.chat.ensureToken().pipe(
      switchMap((token) =>
        fn(new HttpHeaders({ Authorization: `Bearer ${token}` }))
      )
    );
  }

  /**
   * Get (or create) the Google Meet link for an appointment.
   * - Patient call returns 409 if the doctor has not started the call yet.
   * - Outside the join window (10 min before … slot end +30 min) returns 409/410.
   */
  getVideoLink(appointmentId: string): Observable<VideoLinkResponse> {
    return this.withToken((headers) =>
      this.http.get<VideoLinkResponse>(
        `${VIDEO_API}/appointments/${appointmentId}/video-link`,
        { headers }
      )
    );
  }
}
