import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Centralized device detection service.
 *
 * Mobile-first indexing / no-cloaking policy
 * ------------------------------------------
 * SSR responses are intentionally **User-Agent agnostic**. Googlebot
 * Smartphone and Googlebot Desktop must receive byte-identical HTML;
 * otherwise Google treats UA-driven differences as cloaking and our
 * mobile-first indexing signals get penalised.
 *
 * Strategy:
 *   - On the server we report a fixed "desktop" viewport (1280px) so the
 *     full content tree is rendered.
 *   - In the browser we read the live `window.innerWidth` so the
 *     responsive UI hydrates to the actual device.
 *   - Any layout difference between mobile & desktop should be expressed
 *     with CSS media queries — never with `*ngIf` on width — so the SAME
 *     DOM is sent to every crawler.
 */
@Injectable({ providedIn: 'root' })
export class DeviceService {
  private readonly platformId = inject(PLATFORM_ID);

  /** Fixed SSR viewport width — same value for every request, every UA. */
  private static readonly SSR_WIDTH = 1280;

  /** Whether the current device is a mobile phone (<768px) */
  isMobile(): boolean {
    return this.isBrowser ? window.innerWidth < 768 : false;
  }

  /** Whether the current device is a tablet (768–1023px) */
  isTablet(): boolean {
    if (!this.isBrowser) return false;
    const w = window.innerWidth;
    return w >= 768 && w < 1024;
  }

  /** Whether the current device is desktop (≥1024px) */
  isDesktop(): boolean {
    return this.isBrowser ? window.innerWidth >= 1024 : true;
  }

  /** Get viewport width — fixed value during SSR (no UA sniffing). */
  getWidth(): number {
    return this.isBrowser ? window.innerWidth : DeviceService.SSR_WIDTH;
  }

  /** Whether code is running in a browser */
  get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }
}
