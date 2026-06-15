/**
 * Maps free-text doctor/hospital specializations (e.g. "Cardiologist",
 * "ENT Surgeon") to the canonical schema.org MedicalSpecialty enum values
 * that Google's structured-data parser actually understands.
 *
 * Phase 15 P15: emitting raw practitioner titles in the JSON-LD
 * `medicalSpecialty` slot was failing Rich Results validation and reducing
 * the chance of being eligible for medical knowledge-panel features. This
 * helper lets every JSON-LD emission site normalise display strings into
 * the schema.org vocabulary while still falling back to the original label
 * when we have no mapping (so we never strip useful information).
 *
 * Reference: https://schema.org/MedicalSpecialty
 */
const SPECIALTY_LOOKUP: Record<string, string> = {
  cardiologist: 'Cardiovascular',
  cardiology: 'Cardiovascular',
  'cardiac surgeon': 'Cardiovascular',
  dermatologist: 'Dermatologic',
  dermatology: 'Dermatologic',
  'skin specialist': 'Dermatologic',
  endocrinologist: 'Endocrine',
  endocrinology: 'Endocrine',
  diabetologist: 'Endocrine',
  gastroenterologist: 'Gastroenterologic',
  gastroenterology: 'Gastroenterologic',
  'general physician': 'PrimaryCare',
  'general practitioner': 'PrimaryCare',
  gp: 'PrimaryCare',
  'family physician': 'PrimaryCare',
  geneticist: 'Genetic',
  geriatrician: 'Geriatric',
  gynecologist: 'Gynecologic',
  gynaecologist: 'Gynecologic',
  obstetrician: 'Obstetric',
  'obstetrician gynecologist': 'Obstetric',
  hematologist: 'Hematologic',
  haematologist: 'Hematologic',
  'infectious disease': 'Infectious',
  nephrologist: 'Renal',
  nephrology: 'Renal',
  neurologist: 'Neurologic',
  neurology: 'Neurologic',
  neurosurgeon: 'Neurologic',
  'nuclear medicine': 'Nuclear',
  obgyn: 'Obstetric',
  oncologist: 'Oncologic',
  oncology: 'Oncologic',
  ophthalmologist: 'Ophthalmologic',
  'eye specialist': 'Ophthalmologic',
  optometrist: 'Ophthalmologic',
  'orthopedic surgeon': 'Musculoskeletal',
  orthopedist: 'Musculoskeletal',
  orthopaedist: 'Musculoskeletal',
  orthopedics: 'Musculoskeletal',
  orthopaedics: 'Musculoskeletal',
  otolaryngologist: 'Otolaryngologic',
  ent: 'Otolaryngologic',
  'ent specialist': 'Otolaryngologic',
  'ent surgeon': 'Otolaryngologic',
  pathologist: 'Pathology',
  pediatrician: 'Pediatric',
  paediatrician: 'Pediatric',
  pediatrics: 'Pediatric',
  paediatrics: 'Pediatric',
  'plastic surgeon': 'PlasticSurgery',
  'cosmetic surgeon': 'PlasticSurgery',
  podiatrist: 'Podiatric',
  psychiatrist: 'Psychiatric',
  psychiatry: 'Psychiatric',
  psychologist: 'Psychiatric',
  pulmonologist: 'Pulmonary',
  pulmonology: 'Pulmonary',
  'chest specialist': 'Pulmonary',
  radiologist: 'Radiography',
  radiology: 'Radiography',
  'radiation oncologist': 'RadiationOncology',
  rheumatologist: 'Rheumatologic',
  surgeon: 'Surgical',
  'general surgeon': 'Surgical',
  surgery: 'Surgical',
  urologist: 'Urologic',
  urology: 'Urologic',
  dentist: 'Dentistry',
  dental: 'Dentistry',
  'dental surgeon': 'Dentistry',
  physiotherapist: 'PhysicalTherapy',
  physiotherapy: 'PhysicalTherapy',
  'pain management': 'PainMedicine',
  anesthesiologist: 'PrimaryCare',
};

/**
 * Map a single free-text specialty to its canonical schema.org enum value.
 * Falls back to the original (trimmed) string when no mapping exists.
 */
export function toMedicalSpecialty(label: string | null | undefined): string {
  if (!label) return '';
  const key = String(label).trim().toLowerCase();
  if (!key) return '';
  return SPECIALTY_LOOKUP[key] || String(label).trim();
}

/**
 * Map an array of free-text specialties, drop empties, and de-duplicate.
 * Returns `undefined` (rather than an empty array) so callers can omit the
 * field entirely when there is nothing useful to emit.
 */
export function toMedicalSpecialtyList(
  labels: Array<string | null | undefined> | null | undefined
): string[] | undefined {
  if (!Array.isArray(labels) || labels.length === 0) return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of labels) {
    const mapped = toMedicalSpecialty(raw);
    if (!mapped) continue;
    if (seen.has(mapped)) continue;
    seen.add(mapped);
    out.push(mapped);
  }
  return out.length ? out : undefined;
}
