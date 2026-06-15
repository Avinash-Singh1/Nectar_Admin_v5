/**
 * Centralised builder for canonical patient-facing URLs.
 *
 * Every function returns:
 *   - `segments`: an array suitable for Angular `[routerLink]`
 *   - `url`     : a leading-slash absolute path (origin omitted)
 *
 * Routing reference (see `patient-routing.module.ts`):
 *   /                                          → home
 *   /:city                                     → city home
 *   /:city/doctors                             → all doctors in city
 *   /:city/hospitals                           → hospitals in city
 *   /:city/hospitals/:locality                 → hospitals in city + locality
 *   /:city/clinics                             → clinics in city
 *   /:city/clinics/:locality                   → clinics in city + locality
 *   /:city/doctor/:slug                        → doctor profile
 *   /:city/:hospitalType/:slug                 → hospital / clinic profile
 *   /:city/treatment                           → treatments root
 *   /:city/treatment/:department               → treatment department
 *   /:city/treatment/:department/:slug         → treatment procedure
 *   /:city/doctors-for-:service                → service search
 *   /:city/:speciality                         → speciality search
 *   /:city/:speciality/:locality               → speciality + locality
 */

import { environment } from 'src/environments/environment';
import { normalizeCity } from './city-normalizer';

export interface BuiltLink {
  /** Path segments suitable for Angular `[routerLink]`. */
  segments: any[];
  /** Leading-slash absolute path (no origin). */
  url: string;
}

/** Public site origin used for canonical / OG tags. */
export const SITE_ORIGIN: string =
  (environment as any)?.SITE_ORIGIN ||
  (environment as any)?.siteOrigin ||
  'https://nectarplus.health';

// ---------------------------------------------------------------------------
// Slug helpers
// ---------------------------------------------------------------------------

/**
 * Convert any display string into a URL-safe slug.
 * "Dental Surgeon" → "dental-surgeon"
 */
export function slug(value: string | undefined | null): string {
  if (!value) return '';
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Normalise a city name to its canonical slug
 * (e.g. "New Delhi" → "delhi"). Falls back to `slug()`.
 */
export function citySlug(value: string | undefined | null): string {
  if (!value) return '';
  const normalized = normalizeCity(String(value));
  return normalized || slug(value);
}

// ---------------------------------------------------------------------------
// URL assembly helpers
// ---------------------------------------------------------------------------

function build(parts: Array<string | null | undefined>): BuiltLink {
  const clean = parts.filter((p): p is string => !!p && p.length > 0);
  const url = '/' + clean.join('/');
  return { segments: ['/', ...clean], url };
}

/** Convert any internal path/url to an absolute URL with `SITE_ORIGIN`. */
export function absolute(pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) return SITE_ORIGIN;
  const value = String(pathOrUrl).trim();
  if (/^https?:\/\//i.test(value)) return value;
  const path = value.startsWith('/') ? value : '/' + value;
  return SITE_ORIGIN + path;
}

// ---------------------------------------------------------------------------
// Top-level routes
// ---------------------------------------------------------------------------

export function home(): BuiltLink {
  return { segments: ['/'], url: '/' };
}

export function cityHome(city: string): BuiltLink {
  return build([citySlug(city)]);
}

// ---------------------------------------------------------------------------
// Doctor / speciality / service search
// ---------------------------------------------------------------------------

/** /:city/doctors */
export function cityDoctors(city: string): BuiltLink {
  return build([citySlug(city), 'doctors']);
}

/** /:city/:speciality */
export function specializationInCity(city: string, speciality: string): BuiltLink {
  return build([citySlug(city), slug(speciality)]);
}

/** /:city/:speciality/:locality */
export function specializationInLocality(
  city: string,
  speciality: string,
  locality: string,
): BuiltLink {
  return build([citySlug(city), slug(speciality), slug(locality)]);
}

/** /:city/doctors-for-:service */
export function serviceInCity(city: string, service: string): BuiltLink {
  const s = slug(service);
  const c = citySlug(city);
  return {
    segments: ['/', c, `doctors-for-${s}`],
    url: `/${c}/doctors-for-${s}`,
  };
}

/** /:city/doctor/:slug */
export function doctorProfile(city: string, doctorSlug: string): BuiltLink {
  return build([citySlug(city), 'doctor', doctorSlug]);
}

// ---------------------------------------------------------------------------
// Hospitals / clinics
// ---------------------------------------------------------------------------

/** /:city/hospitals */
export function cityHospitals(city: string): BuiltLink {
  return build([citySlug(city), 'hospitals']);
}

/** /:city/clinics */
export function cityClinics(city: string): BuiltLink {
  return build([citySlug(city), 'clinics']);
}

/** /:city/hospitals[/locality] */
export function hospitalsInCitySegment(city: string, locality?: string | null): BuiltLink {
  const c = citySlug(city);
  const loc = locality ? slug(locality) : '';
  return loc ? build([c, 'hospitals', loc]) : build([c, 'hospitals']);
}

/** /:city/clinics[/locality] */
export function clinicsInCitySegment(city: string, locality?: string | null): BuiltLink {
  const c = citySlug(city);
  const loc = locality ? slug(locality) : '';
  return loc ? build([c, 'clinics', loc]) : build([c, 'clinics']);
}

/** /:city/hospital/:slug */
export function hospitalProfile(city: string, establishmentSlug: string): BuiltLink {
  return build([citySlug(city), 'hospital', establishmentSlug]);
}

/** /:city/clinic/:slug */
export function clinicProfile(city: string, establishmentSlug: string): BuiltLink {
  return build([citySlug(city), 'clinic', establishmentSlug]);
}

/** /:city/:hospitalType/:slug — generic for any singular hospital-type slug. */
export function establishmentProfile(
  city: string,
  hospitalTypeSlug: string,
  establishmentSlug: string,
): BuiltLink {
  return build([citySlug(city), hospitalTypeSlug, establishmentSlug]);
}

// ---------------------------------------------------------------------------
// Treatment / procedure
// ---------------------------------------------------------------------------

/** /:city/treatment */
export function treatmentsInCity(city: string): BuiltLink {
  return build([citySlug(city), 'treatment']);
}

/** /:city/treatment/:department */
export function treatmentDepartment(city: string, department: string): BuiltLink {
  return build([citySlug(city), 'treatment', slug(department)]);
}

/** /:city/treatment/:department/:procedure */
export function treatmentProcedure(
  city: string,
  department: string,
  procedure: string,
): BuiltLink {
  return build([citySlug(city), 'treatment', slug(department), slug(procedure)]);
}
