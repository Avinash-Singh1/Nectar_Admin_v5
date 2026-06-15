
import { Component, Inject, OnInit, DOCUMENT } from "@angular/core";
import { Title, Meta } from "@angular/platform-browser";
import { SeoService } from "src/app/services/seo.service";

@Component({
  standalone: false,
  selector: "nectar-about-container",
  templateUrl: "./about-container.component.html",
  styleUrls: ["./about-container.component.scss"],
})
export class AboutContainerComponent implements OnInit {
  activeTab: string = "about";
  constructor(
    private title: Title,
    private seoService: SeoService,
    @Inject(DOCUMENT) public document: any
  ) {}

  ngOnInit(): void {
    this.settingTagsAndTitles();
  }

  settingTagsAndTitles() {
    // P10/P8: page-specific About Us title + concise description (Google
    // truncates titles >60 chars and descriptions >155). Generic boilerplate
    // about doctor consultations was a duplicate of the homepage tag.
    const aboutTitle =
      "About NectarPlus Health \u2014 Trusted Doctor & Hospital Network in India";
    const aboutDescription =
      "Learn about NectarPlus Health \u2014 our mission, leadership, and commitment to making verified doctors, clinics, and hospitals across India easy to find and book.";

    this.title.setTitle(aboutTitle);
    // this.meta.addTags();
    this.seoService.updateTags([
      {
        name: "description",
        content: aboutDescription,
      },
      {
        property: "og:title",
        content: aboutTitle,
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:url",
        content: this.seoService.getCurrentCanonicalUrl(),
      },
      {
        property: "og:image",
        content:
          "https://nectarplus.health/assets/images/svg/nectarLogo.png",
      },
      {
        property: "og:description",
        content: aboutDescription,
      },
      {
        name: "twitter:card",
        property: "summary_large_image",
      },
      {
        name: "twitter:site",
        content: '@nectarhealth_IN',
      },
      {
        name: "twitter:title",
        property: aboutTitle,
      },
      {
        name: "twitter:description",
        content: aboutDescription,
      },
      {
        name: "twitter:image",
        content:
          "https://nectarplus.health/assets/images/svg/nectarLogo.png",
      },
    ]);
  }
}
