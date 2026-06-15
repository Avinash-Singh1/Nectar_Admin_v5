import { Component, Inject, OnDestroy, OnInit, DOCUMENT } from "@angular/core";
import { EventService } from "src/app/services/event.service";
import { Title } from "@angular/platform-browser";
import { SeoService } from "src/app/services/seo.service";

@Component({
  standalone: false,
  selector: "nectar-payment-refund-policy",
  templateUrl: "./payment-refund-policy.component.html",
  styleUrls: ["./payment-refund-policy.component.scss"],
})
export class PaymentRefundPolicyComponent implements OnInit, OnDestroy {
  constructor(
    private eventService: EventService,
    private title: Title,
    private seoService: SeoService,
    @Inject(DOCUMENT) public document: any
  ) {}

  ngOnInit(): void {
    this.title.setTitle("Payment & Refund Policy | Nectar Plus Healthcare");
    this.seoService.updateTags([
      { name: "description", content: "Understand the transaction fees, platform commissions, cancellation charges, and refund rules on Nectar Plus." },
      { property: "og:title", content: "Payment & Refund Policy | Nectar Plus Healthcare" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: this.seoService.getCurrentCanonicalUrl() }
    ]);
    this.eventService.broadcastEvent("bgColor", "orange");
  }

  ngOnDestroy(): void {
    this.eventService.broadcastEvent("bgColor", "white");
  }
}
