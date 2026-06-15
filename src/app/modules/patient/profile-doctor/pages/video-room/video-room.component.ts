// src/app/modules/patient/profile-doctor/pages/video-room/video-room.component.ts
import { Component, Inject, OnDestroy, OnInit } from "@angular/core";
import { DomSanitizer, SafeResourceUrl } from "@angular/platform-browser";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { VideoService } from "src/app/services/video.service";

export interface VideoRoomData {
  appointmentId: string;
  doctorName?: string;
  patientName?: string;
  scheduledAt?: string | Date;
}

@Component({
  standalone: false,
  selector: "nectar-video-room",
  templateUrl: "./video-room.component.html",
  styleUrls: ["./video-room.component.scss"],
})
export class VideoRoomComponent implements OnInit, OnDestroy {
  loading = true;
  error: string | null = null;
  meetingUrl: string | null = null;
  safeMeetingUrl: SafeResourceUrl | null = null;
  iframeBlocked = false;
  /** True if the doctor hasn't created the link yet — patient must wait. */
  waitingForDoctor = false;

  private fallbackTimer: any = null;
  private retryTimer: any = null;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: VideoRoomData,
    public dialogRef: MatDialogRef<VideoRoomComponent>,
    private video: VideoService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.fetchLink();
  }

  ngOnDestroy(): void {
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
  }

  fetchLink(): void {
    this.loading = true;
    this.error = null;
    this.waitingForDoctor = false;

    this.video.getVideoLink(this.data.appointmentId).subscribe({
      next: (res) => {
        this.loading = false;
        const r = res?.result;
        if (!r?.meetingUrl) {
          this.error = "Could not get the video link.";
          return;
        }
        this.meetingUrl = r.meetingUrl;
        this.safeMeetingUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
          r.meetingUrl
        );
        // Google Meet sets X-Frame-Options: DENY for non-Workspace links
        // → flip to fallback after 4s if no real load fires.
        this.fallbackTimer = setTimeout(() => {
          if (!this.iframeBlocked) this.iframeBlocked = true;
        }, 4000);
      },
      error: (err) => {
        this.loading = false;
        const status = err?.status;
        const msg = err?.error?.message || "Could not get the video link.";

        // 409 with no meeting yet → doctor hasn't started, auto-retry every 6s.
        if (status === 409 && /hasn't started/i.test(msg)) {
          this.waitingForDoctor = true;
          this.error = msg;
          this.retryTimer = setTimeout(() => this.fetchLink(), 6000);
          return;
        }
        this.error = msg;
      },
    });
  }

  openInNewTab(): void {
    if (this.meetingUrl) {
      window.open(this.meetingUrl, "_blank", "noopener,noreferrer");
    }
  }

  copyLink(): void {
    if (!this.meetingUrl) return;
    try {
      navigator.clipboard?.writeText(this.meetingUrl);
    } catch {
      /* noop */
    }
  }

  close(): void {
    this.dialogRef.close();
  }
}
