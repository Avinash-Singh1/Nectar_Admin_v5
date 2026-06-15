import { Component, OnDestroy, OnInit } from "@angular/core";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";
import { EventService } from "src/app/services/event.service";

interface ProfileNavItem {
  key: string;
  label: string;
  shortLabel: string;
  link: string;
  exact?: boolean;
}

@Component({
  standalone: false,
  selector: "nectar-profile-container",
  templateUrl: "./profile-container.component.html",
  styleUrls: ["./profile-container.component.scss"],
})
export class ProfileContainerComponent implements OnInit, OnDestroy {
  userDetail: any;
  private destroy$ = new Subject<void>();

  navItems: ProfileNavItem[] = [
    { key: "appointments", label: "My Appointments", shortLabel: "Appointments", link: "/profile", exact: true },
    { key: "payments", label: "Payments", shortLabel: "Payments", link: "/profile/payments" },
    { key: "prescriptions", label: "Prescriptions", shortLabel: "Prescriptions", link: "/profile/prescriptions" },
    { key: "reports", label: "Medical Reports", shortLabel: "Reports", link: "/profile/medical-reports" },
    { key: "feedback", label: "My Feedback", shortLabel: "Feedback", link: "/profile/feedbacks" },
    { key: "messages", label: "Messages", shortLabel: "Messages", link: "/profile/messages" },
    { key: "personal", label: "Personal Information", shortLabel: "Personal Info", link: "/profile/personal-info" },
    { key: "settings", label: "Settings", shortLabel: "Settings", link: "/profile/settings" },
  ];

  constructor(private eventService: EventService) {}

  ngOnInit(): void {
    // Listen for user data already fetched by the global header.
    this.eventService
      .getEvent<any>("user-data")
      .pipe(takeUntil(this.destroy$))
      .subscribe((data: any) => {
        if (data) {
          this.userDetail = data;
        }
      });

    // Ask the header to (re)broadcast the cached user data — header refetches
    // only if it doesn't have it yet, so no duplicate API call here.
    this.eventService.broadcastEvent("reset-header", true);
  }

  /** Time-of-day aware greeting for the mobile hero. */
  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }

  /** First name only, for the greeting line. */
  get firstName(): string {
    const name = this.userDetail?.fullName as string | undefined;
    if (!name) return "";
    return name.trim().split(/\s+/)[0];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
