# Patient Frontend — CLAUDE.md

> Angular 21 SSR app for patients. Talks to Patient Backend (port 6000) and
> Doctor Backend (port 3000) for chat. Do NOT use Tailwind — vanilla CSS + Bootstrap.

---

## What This App Does

Patient-facing web app (Angular Universal / SSR) for the Nectar Plus healthcare platform:
- Doctor and hospital search with city/speciality URL routing
- Appointment booking with Razorpay payment integration
- In-app chat with doctors (routed to Doctor backend)
- Patient profile, medical reports, and appointment history
- SEO-optimised server-side rendering with dynamic sitemaps
- Receives Feature Announcements via backend Email/WhatsApp orchestration

---

## Run

```bash
npm install
npm start              # ng serve --port 4400 (dev)
npm run build:ssr      # SSR production build
npm run serve:ssr      # Serve SSR bundle locally
```

---

## Deploy to VPS (read.nectarplus.health → port 6001)

Build locally, rsync `dist/` to VPS, install deps with `--ignore-scripts` (the
`postinstall` script references `scripts/patch-angular-build.js` which is not
uploaded), then PM2 reload.

```bash
# From amritjames_V21/nectar-plus-web-fe:
npm run build
sshpass -p '<VPS_PASS>' rsync -avz --delete -e "ssh -o StrictHostKeyChecking=no" \
  --exclude="node_modules" --exclude=".git" --exclude="src" \
  ./dist/ root@82.112.237.181:/var/www/Nectar-Patient-Fe-v4/dist/
sshpass -p '<VPS_PASS>' scp -o StrictHostKeyChecking=no \
  package.json package-lock.json root@82.112.237.181:/var/www/Nectar-Patient-Fe-v4/
sshpass -p '<VPS_PASS>' ssh root@82.112.237.181 \
  "source /root/.nvm/nvm.sh && cd /var/www/Nectar-Patient-Fe-v4 && \
   npm install --omit=dev --legacy-peer-deps --ignore-scripts && \
   pm2 reload Nectar-Patient-Fe --update-env"
```

**After every deploy that touches SEO/schema — flush Redis + reload PM2:**
```bash
sshpass -p '<VPS_PASS>' ssh root@82.112.237.181 \
  "redis-cli -h 82.112.237.181 -p 6379 -a <REDIS_PASS> --no-auth-warning FLUSHALL && \
   source /root/.nvm/nvm.sh && pm2 reload Nectar-Patient-Fe --update-env"
```
> Redis only holds `app_cache:*` and `doctors:*` keys — no OTP/session data.
> FLUSHALL is safe. The backend repopulates the cache automatically on next requests.

---

## Key Config

**`src/environments/environment.ts` (Development)**
```typescript
baseUrl:    'http://localhost:3000/api/'  // Patient backend (proxied locally)
chatApiUrl: 'http://localhost:3000'       // Doctor backend (chat only)
```


**`src/environments/environment.prod.ts` (Deployment - VPS)**
```typescript
baseUrl:    'https://readapi.nectarplus.health/api/'
chatApiUrl: 'https://readdoctorapi.nectarplus.health'
```

> ⚠️ The app talks to **two** backends. All chat API calls go to `chatApiUrl`.
> Everything else goes to `baseUrl`.

### Sitemap, Cache & CORS Proxy
In production, sitemaps requests (`/sitemap-index.xml`, `/sitemap-*.xml`) and sitemap-sync triggers (`/sync-sitemap`, `/sync-sitemap-by-type`, `/clear-cache`) are proxied inside the SSR engine ([server.ts](file:///Users/amritjames/amritjames/amritjames_V21/nectar-plus-web-fe/server.ts)) via local loopback to backend (Port `6000`). This bypasses external DNS resolution and resolves CORS preflight requests from the admin portal (`readadminv2.nectarplus.health`).
- **SSR Page Cache Cleared on Sync**: When proxying `POST /clear-cache`, the SSR engine also calls `ssrCache.clear()` locally to flush its in-memory LRU page cache (up to 200 entries), ensuring subsequent patient visits trigger a fresh render.


---

## Project Structure

```
src/app/
├── modules/
│   ├── patient/              # Main patient module
│   │   ├── patient-routing.module.ts   # Complex route config with URL matchers
│   │   ├── components/
│   │   │   ├── book-appointmnet/       # Appointment booking flow + Razorpay
│   │   │   ├── confirm-appointment/
│   │   │   ├── cancel-appointment/
│   │   │   └── reschedule-appointment/
│   │   ├── pages/
│   │   │   ├── hospitals/              # Doctor & hospital detail pages
│   │   │   └── hospitalslist/          # City-based listing pages
│   │   ├── doctor-search-result/       # /:city/:speciality
│   │   └── service-search-result/      # /:city/doctors-for-:service
│   ├── auth/                 # Patient login/register
│   └── registration-process/ # Doctor onboarding
├── services/                 # ← All API calls live here
│   ├── api.service.ts        # Central HttpClient wrapper
│   ├── payment.service.ts    # Razorpay checkout flow (loadScript → order → verify)
│   ├── chat.service.ts       # Chat + auth bridge to Doctor backend
│   ├── search.service.ts     # Doctor/hospital search (32KB — largest service)
│   └── seo.service.ts        # Meta tags, canonical URLs
└── guards/
    ├── auth.guard.ts         # Redirects unauthenticated users
    └── reverse-authguard.guard.ts  # Redirects logged-in users away from /auth
```

---

## Routing Notes

The patient routing uses **custom URL matchers** for SEO-friendly routes:

- `/:city` — city landing (uses `cityMatcher` to exclude reserved paths)
- `/:city/:speciality` — doctor search
- `/:city/:hospitalType/:slug` — hospital detail (uses `isHospitalTypeMatch`)
- `/:city/doctors-for-:service` — service search (uses `doctorsForServiceMatcher`)

**Do NOT add simple path routes** that could conflict with these dynamic matchers.
Always check `VALID_CITIES` and `RESERVED_PATHS` constants before adding new top-level routes.

---

## Payment Flow

The Razorpay flow is entirely contained in `services/payment.service.ts`:
1. `createOrderAndCheckout(input)` calls `POST /payment/create-order`
2. Opens Razorpay modal (loads script once, cached)
3. On success: calls `POST /payment/verify` with signature
4. Returns `{ appointmentId, paymentRecordId, slotConflict }`

**Never bypass this service** to call payment endpoints directly from a component.

---

## Chat Auth Bridge

The chat feature requires a separate JWT from the Doctor backend.  
`services/chat.service.ts` handles this automatically:
1. On first chat call, reads `phone` from localStorage
2. Calls `POST http://localhost:3000/api/v1/chat/auth/bridge`
3. Stores the returned `nplus_chat_token` in **sessionStorage**
4. Uses this token for all subsequent chat API calls

> If a user logs out, call `chatService.clear()` to wipe the chat session.

---

## Key Conventions

- API calls always go through `ApiService` (`services/api.service.ts`) — never use
  raw `HttpClient` in components
- Auth token: stored in localStorage, key = check `storage.service.ts` for the key name
- SSR-safe: use `isPlatformBrowser` before accessing `window`, `document`, `sessionStorage`
- Money: amounts received from backend are in **paise** — divide by 100 for display
- Slot time constant: `environment.DOCTOR_SLOT_TIME = 900000` ms (15 minutes)

---

## Schema.org — Doctor Details Page

File: `src/app/modules/patient/pages/hospitals/doctor-details/doctor-details.component.ts`

Three JSON-LD scripts are emitted per doctor page:

| Script ID | Type | Trigger |
|---|---|---|
| `schema-breadcrumblist-page` | `BreadcrumbList` | `settingSchemaMarkUpForBreadcrumb()` — on data load |
| `schema-physician` | `Physician` | `settingSchemaMarkupForProfile()` — on data load + again with reviews |
| `schema-faqpage` | `FAQPage` | Inside `settingSchemaMarkupForProfile()` — only when `doc.faqs` exists |

### Physician schema structure (correct pattern)

```json
{
  "@context": "https://schema.org",
  "@type": "Physician",
  "@id": "https://nectarplus.health/{city}/doctor/{slug}#physician",
  "name": "Dr. Full Name",
  "medicalSpecialty": ["https://schema.org/Orthopedic"],
  "hospitalAffiliation": [{ "@type": "Hospital", ... }],
  "aggregateRating": { "@type": "AggregateRating", ... },
  "mainEntityOfPage": {
    "@type": "ProfilePage",
    "@id": "https://nectarplus.health/{city}/doctor/{slug}"
  }
}
```

### Critical rules

1. **`@type` MUST be `Physician`** — never revert to `Person`. `Person` produces zero
   medical rich results in Google Search. `Physician` is a subtype of `MedicalBusiness`
   and is required for Google's doctor rich result card.

2. **`Physician` is the top-level entity** — it references `ProfilePage` via
   `mainEntityOfPage`. Do NOT wrap `Physician` inside `ProfilePage.mainEntity`
   (that was the old broken pattern).

3. **`medicalSpecialty` must be attached to `physicianLd`** — the `allowedSpecialties`
   map resolves names to `https://schema.org/*` enum URLs. Always keep this map
   up to date when new specializations are added to the platform.

4. **`gettingReviewData()` guard uses `doctorDetail.fullName`** — the field is
   `fullName`, not `name`. Never change this guard to `doctorDetail.name` or
   reviews will never be included in the schema.

5. **`identifier` is a `PropertyValue`** — not a bare string. Schema.org requires
   typed identifiers for structured data validators.

6. **`image` is an `ImageObject`** — not an array of strings. Richer for image
   rich results.

7. **Only `hospitalAffiliation`** — do not re-add `worksFor` or `affiliation` with
   the same establishment data. They were redundant duplicates.

8. **Exclusive JSON-LD** — Structured data must be injected via JSON-LD exclusively (using `seoService.setJsonLd`). Never mix this with inline HTML Microdata tags (`itemscope`, `itemtype`, `itemprop`) in components/templates (e.g. `treatment-faq-section.component.html`), as it generates duplicate entities in crawlers.

9. **Google Maps Redirects**: When coordinates are the default New Delhi coordinates `[77.216721, 28.6448]`, components must fall back to text-based address search using `getStateName` translation logic. If a component mutates the address object (like `DoctorAboutSectionComponent`), copy/preserve the original address object first. Also ensure `getStateName` handles both ObjectID and string state names (e.g. `'MAHARASHTRA'`).

### Testing


Validate with: https://search.google.com/test/rich-results
Expected result: "Physician" rich result detected with `medicalSpecialty`, `aggregateRating`, `hospitalAffiliation`.

---

## What NOT to Change

- URL matcher functions in `patient-routing.module.ts` — SEO impact is immediate
- `payment.service.ts` `createOrderAndCheckout()` — any change risks broken payments
- `chat.service.ts` `ensureToken()` — manages the cross-service auth bridge
- `src/environments/environment.prod.ts` — check with team before changing prod URLs
- `settingSchemaMarkupForProfile()` `@type: "Physician"` — see Schema.org section above

### Doctor City-Based Search (June 2026)

**Search Rule:** When making calls to search autocomplete (`/api/v1/patient/homepage/autocomplete`) or doctor search (`/api/v1/doctor/get-all-doctors`), results are matched against the doctor's primary profile/signup city (`doctor.city`), not the establishment city (`address.city`).
- Delhi doctors (like Dr. Amrit James) will only be returned when the city parameter is set to Delhi, even if they have video consultation establishments. Selecting Noida or Gurgaon will not return them.

### Patient-Side Video Booking Tab Fix (June 2026)

**Problem:** Booking a slot for a video consultation on a doctor's profile (e.g. `mr-tom-test-joint-replacement-surgeon`) incorrectly redirected the patient to the In-Clinic booking view on the `/appointment-booking` page.
**Root Cause:** Two issues:
1. In `clinicappointment.component.ts` and `clinic-visit-appointment.component.ts`, when the establishment's `consultationType` was `'video'`, it incorrectly set `selectedTab = 1` (In-Clinic) and `hideFlagTab = 2` (Video tab disabled). This stored `appoint-type` as `"1"` in `localStorage`, which was then read by `BookAppointmnetComponent` on `/appointment-booking` page.
2. Additionally, the booking page (`book-appointmnet.component.html` and `.ts`) and doctor details page (`doctor-details.component.ts`) read and stored consultation fees from the main doctor profile document (which can have `undefined` values for `videoConsultationFees` or `consultationFees`), which hid the Video Consultation card on `/appointment-booking` and failed to check/select the active card.
**Fix:** 
1. Corrected the calendar components to set `selectedTab = 2` and `hideFlagTab = 1` when `consultationType === 'video'`.
2. Updated the doctor details page to store the selected establishment's fees as the primary source in `doctor-detail` localStorage, and updated the booking page HTML/TS to read/evaluate fees from the selected slot's timing object (`timing?.consultFee` / `timing?.consultVideoFee`) rather than the unpopulated doctor profile fields.



### Confirm-Booking Page — Rescheduled Status Display (June 2026)

**Problem:** The `/confirm-booking` page (`confirm-appointment.component.html / .ts`) showed "Appointment Confirmed" and two ticked steps for ALL appointments — both new bookings and post-reschedule visits. This made rescheduled appointments look "Completed" with no indication of the new slot time.

**Root Cause:** `details?.status` and `details?.rescheduledFrom` were never populated — the backend `findAppointment` aggregation silently excluded these fields (see Patient Backend CLAUDE.md rule). The template had no conditional display logic.

**Fix applied to `confirm-appointment.component.html`:**
- Hero `<h2>` is now dynamic: shows **"Appointment Rescheduled"** when `details?.rescheduledFrom` is truthy, otherwise "Appointment Confirmed".
- Hero `<p>` is dynamic: shows "Your appointment has been moved to the new slot below." vs. SMS confirmation message.
- An amber **"Rescheduled · Upcoming"** notice card (shown only when `rescheduledFrom` is set) displays the new confirmed slot: `details?.date | date:'EEE, MMM d, yyyy · h:mm a'`.
- A green **"Upcoming"** pill badge for fresh bookings (`status === 0`, no `rescheduledFrom`).
- A **"Pending Visit"** / **"Completed"** status chip inside the Appointment Details card header driven by `details?.status`.

**What NOT to change:**
- Do not hard-code the hero heading back to "Appointment Confirmed" — the `rescheduledFrom` conditional is intentional.
- The `status` and `rescheduledFrom` fields now flow from the backend; any aggregation change in `services/appointment.js` must preserve these fields in the `$project`.

### Legal Policies & Standalone Payment Refund Page (June 2026)

**Problem:** The Terms & Conditions (both main page and auth modal) stated that all consultation fees are paid in-person at the clinic and that Nectar Plus offers no refunds. This directly contradicted the active Razorpay prepayment model.

**Fix:**
- Updated Sections 3.4 and 4.10 inside the main terms page `terms-conditions.component.html` and the auth dialog modal `terms-condition.component.html` to reflect online pre-payment bookings, default 29.50% platform commission, and automated patient/doctor cancellation refund policies.
- Implemented a standalone page `/payment-refund-policy` (component class `PaymentRefundPolicyComponent`) containing detailed terms on splits (29.50% commission, 2.36% gateway fee) and cancellations.
- Added `'payment-refund-policy'` to `RESERVED_PATHS` in `valid-cities.constant.ts` to prevent dynamic city-route collisions.
- Registered footer route in `footer.component.ts` and added links to the bottom bar in `footer.component.html`.

### Get Direction Fallback Crash Fix (June 2026)

**Problem:** Clicking "Get Direction" on the doctor profile page clinic cards resulted in an application crash (`TypeError: Cannot read properties of undefined (reading 'find')`). This occurred when the target clinic coordinates matched New Delhi's default coordinates `[77.216721, 28.6448]`, triggering a fallback address geocode search that called `getStateName()` while `this.stateList` was uninitialized.

**Fix:**
- Uncommented the `getState()` service request inside `AboutSectionComponent` (`about-section.component.ts`) and registered it in `ngOnInit()` to fetch state metadata on load.
- Added a safety validation check in `getStateName()` to instantly return `'Unknown State'` if `this.stateList` is null or undefined.

### Dynamic Routing, WhatsApp formatting, and Lead Capture Validation (June 2026)

**Fixes:**
- **Dynamic View All Doctors Routing:** Modified `TreatmentDoctorsSectionComponent` (`treatment-doctors-section.component.ts` and `.html`) to dynamically construct routing paths targetting specific specialization links (e.g. `/${city}/${specializationSlug}`) rather than generic listings (e.g. `/${city}/doctors`). Passed from `TreatmentPageComponent` as `[specializationSlug]="treatment?.specializationIds?.[0]?.slug || ''"`.
- **WhatsApp formatting:** Cleaned phone numbers by stripping spaces inside `whatsappLink` getters across 6 components using `.replace(/[^0-9+]/g, '')`.
- **10-Digit Mobile validation:** Integrated `ToastrService` into `TreatmentPageComponent` and `TreatmentHeroComponent` to validate that entered phone numbers consist of exactly 10 digits before form submission. Updated reactive form controls in `EnquiryComponent` to utilize `Validators.pattern("^[0-9]{10}$")`.


### GSC Indexing Fix — Soft-404 on Empty Clinic/Hospital Listings (June 2026)

**Problem:** Google Search Console reported 2,146 pages with "Soft 404 (validation failed)". Clinic and hospital listing pages (e.g. `/delhi/clinics/some-deleted-locality`) returned HTTP 200 with zero results — no HTTP 404 signal visible to Googlebot.

**Root Cause:** `ClinicslistingsComponent` (`hospitalslist/clinicslistings/`) and `HospitalslistingComponent` (`hospitalslist/hospitalslisting/`) both called `router.navigate(['/page-not-found'])` in their empty-results block **but did NOT call** `seoService.noIndexRobot()` or `seoService.setNotFoundStatus()`. The SSR Express layer had no prerender-status-code signal, so it sent HTTP 200 with an empty-content page.

**Fix:** Added these two calls immediately before `router.navigate()` in both components' empty-results guard:
```typescript
this.seoService.noIndexRobot();       // sets <meta name="robots" content="noindex, nofollow">
this.seoService.setNotFoundStatus();  // sets <meta name="prerender-status-code" content="404">
this.router.navigate(['/page-not-found'], { skipLocationChange: true });
```
`setNotFoundStatus()` injects the `prerender-status-code: 404` meta tag that `server.ts` reads and converts to a real **HTTP 404** response header during SSR.

**Files changed:**
- `src/app/modules/patient/pages/hospitalslist/clinicslistings/clinicslistings.component.ts`
- `src/app/modules/patient/pages/hospitalslist/hospitalslisting/hospitalslisting.component.ts`

**Invariant — MUST NOT BREAK:** Any listing component that can produce an empty result set MUST signal `noIndexRobot()` + `setNotFoundStatus()` before the client-side redirect. This is already the correct pattern in `doctor-search-result.component.ts` — all listing components must match it.
