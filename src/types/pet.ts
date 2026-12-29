export type Species = "DOG" | "CAT";
export type Gender = "MALE" | "FEMALE" | "UNKNOWN";
export type PetSize = "SMALL" | "MEDIUM" | "LARGE" | "X_LARGE";
/** F-G.4: usado por la calculadora de grooming (tamaño × pelo) —
 *  distinto de `PetSize`, que es el enum legacy de 4 niveles. */
export type CoatType = "SHORT" | "LONG";

/** Shape returned by /pets/breeds/, /pets/food-types/, /pets/food-brands/. */
export interface LookupOption {
  id: string;
  name: string;
  slug: string;
}

export interface Pet {
  id: string;
  name: string;
  species: Species | null;
  breed: LookupOption | null;
  birth_date: string | null;
  gender: Gender | null;
  food_type: LookupOption | null;
  food_brand: LookupOption | null;
  /** Legacy — kept in DB but not surfaced in the customer form. */
  size: PetSize | null;
  weight: string | null;
  /** F-G.4: opcional — solo se pide al editar el perfil completo,
   *  necesario para cotizar servicios de grooming por tamaño/pelo. */
  coat_type: CoatType | null;
  microchip_id: string | null;
  photo: string | null;
  health_notes: string;
  allergies: string;
  age_years: number;
  onboarding_status: string;
  onboarding_completion_percentage: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PetListItem {
  id: string;
  name: string;
  species: Species | null;
  breed: LookupOption | null;
  gender: Gender | null;
  age_years: number;
  onboarding_status: string;
  onboarding_completion_percentage: number;
  photo: string | null;
  is_active: boolean;
  created_at: string;
}

export interface PetListParams {
  page?: number;
  search?: string;
  is_active?: boolean;
}

/** species is auto-set to DOG by the backend, so the form never sends it. */
export interface CreatePetPayload {
  name: string;
  /** F-E.1: obligatorio en create (backend rechaza sin él). */
  size: PetSize;
  gender?: Gender;
  breed?: string;
  food_type?: string;
  food_brand?: string;
  birth_date?: string;
  /** F-G.4: opcional — a diferencia de weight, el endpoint de create
   *  (PetBasicSerializer) sí lo acepta desde el alta. */
  coat_type?: CoatType;
}

export interface UpdatePetBasicPayload {
  name?: string;
  /** F-E.1: opcional en update (backend permite omitir si el pet
   *  ya tenía uno; obligatorio si no lo tenía). */
  size?: PetSize;
  gender?: Gender;
  breed?: string;
  food_type?: string;
  birth_date?: string;
}

export interface UpdatePetCompletePayload {
  food_brand?: string;
  photo?: string;
  health_notes?: string;
  allergies?: string;
  /** F-G.4: ambos opcionales — necesarios para cotizar grooming por
   *  tamaño/pelo, pero nadie debería tener que llenarlos si nunca
   *  reserva ese servicio. */
  weight?: string;
  coat_type?: CoatType;
}

export type OnboardingLevel = "MINIMAL" | "BASIC" | "COMPLETE";

export interface OnboardingStatus {
  id: string;
  name: string;
  onboarding_status: OnboardingLevel;
  completion_percentage: number;
  missing_for_basic: string[];
  missing_for_complete: string[];
}

export interface MedicalRecord {
  id: string;
  pet: string;
  record_type: string;
  record_type_display: string;
  date: string;
  diagnosis: string;
  treatment: string;
  vet_name: string;
  vet_clinic: string;
  notes: string;
  attachments?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Vaccination {
  id: string;
  pet: string;
  pet_name: string;
  vaccine_name: string;
  administered_date: string;
  next_due_date: string | null;
  batch_number: string;
  veterinarian: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** F-I: estado del pipeline VLM (Dog-ID) sobre una cartilla.
 *  El frontend polea el detail hasta que sea terminal (EXTRACTED
 *  /CONFIRMED/FAILED/MANUAL). */
export type VlmExtractionStatus =
  | "NOT_APPLICABLE"
  | "PENDING"
  | "PROCESSING"
  | "EXTRACTED"
  | "CONFIRMED"
  | "MANUAL"
  | "FAILED";

/** F-I: página adicional de un documento multi-hoja (cartilla). */
export interface MedicalDocumentPage {
  id: string;
  file: string;
  page_index: number;
}

export interface PetDocument {
  id: string;
  pet: string;
  document_type: string;
  document_type_display: string;
  file: string | null;
  /** F-I: páginas extra (cartillas multi-hoja). Vacía en docs de
   *  un solo archivo. */
  pages: MedicalDocumentPage[];
  description: string;
  uploaded_date: string;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  uploaded_by_user_type: string | null;
  vlm_extraction_status: VlmExtractionStatus;
  vlm_extraction_status_display: string;
  vlm_extracted_at: string | null;
  /** F-I: JSON crudo devuelto por Dog-ID; el form de confirmación
   *  lo consume para prellenar campos con badges de confianza. */
  vlm_raw_extraction: VlmRawExtraction | null;
  vlm_extraction_error: string;
  /** F-I: vacunas actualmente confirmadas por este doc — el sheet
   *  las usa como fuente de verdad después de CONFIRMED (en lugar
   *  de re-mostrar vlm_raw_extraction, que es el output ORIGINAL
   *  del VLM y no refleja las ediciones del cliente). */
  confirmed_vaccinations: ConfirmedVaccinationRow[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** F-I: forma de las vacunas confirmadas embebidas en el detail
 *  del doc, ordenadas por administered_date. */
export interface ConfirmedVaccinationRow {
  id: string;
  vaccine_name: string;
  vaccine_type: string;
  administered_date: string | null;
  next_due_date: string | null;
  vet_name: string;
  vet_clinic: string;
  batch_number: string;
}

/** F-I: forma del JSON crudo que Dog-ID devuelve. Es el output del
 *  VLM más metadata de calibración; el frontend lo usa read-only
 *  para poblar la Caja 3. */
export interface VlmRawExtraction {
  posibles_multiples_perros?: boolean;
  paciente?: {
    nombre?: string | null;
    especie?: string | null;
    raza?: string | null;
    fecha_nacimiento?: string | null;
  };
  vacunas?: VlmExtractedVaccine[];
  proveedor?: string;
  modelo?: string;
  /** Metadata libre — puede contener duraciones, tokens, etc. */
  [key: string]: unknown;
}

export interface VlmExtractedVaccine {
  nombre_crudo?: string;
  fecha_aplicacion?: string | null;
  proxima_dosis?: string | null;
  confianza?: "alta" | "media" | "baja" | string;
  categoria?: string;
  /** VaccineType del backend cuando el VLM lo puede mapear. */
  tipo?: string;
}

/** F-I: enum de tipos de vacuna aceptados por el backend en
 *  confirm-cartilla. Debe mantenerse sincronizado con
 *  pets.models.VaccineType. */
export type VaccineType =
  | "RABIA"
  | "MOQUILLO"
  | "PARVOVIRUS"
  | "LEPTOSPIROSIS"
  | "BORDETELLA"
  | "HEPATITIS"
  | "PARAINFLUENZA"
  | "TRIPLE_FELINA"
  | "LEUCEMIA_FELINA"
  | "OTRO";

export const VACCINE_TYPE_LABEL: Record<VaccineType, string> = {
  RABIA: "Rabia",
  MOQUILLO: "Moquillo",
  PARVOVIRUS: "Parvovirus",
  LEPTOSPIROSIS: "Leptospirosis",
  BORDETELLA: "Bordetella",
  HEPATITIS: "Hepatitis",
  PARAINFLUENZA: "Parainfluenza",
  TRIPLE_FELINA: "Triple Felina",
  LEUCEMIA_FELINA: "Leucemia Felina",
  OTRO: "Otro",
};

/** F-I: payload de una vacuna confirmada — lo que el usuario acepta
 *  en la Caja 3 (o digita a mano si el VLM falló). */
export interface ConfirmedVaccinationInput {
  vaccine_name: string;
  vaccine_type: VaccineType;
  administered_date: string;
  next_due_date?: string | null;
  vet_name?: string;
  vet_clinic?: string;
  batch_number?: string;
}

export interface ConfirmCartillaPayload {
  vaccinations: ConfirmedVaccinationInput[];
  /** F-I #6 optimistic locking. Backend responde 409 si el doc
   *  fue modificado desde este timestamp (staff editando en
   *  paralelo, por ejemplo). */
  expected_updated_at?: string;
}

export const SPECIES_LABEL: Record<Species, string> = {
  DOG: "Perro",
  CAT: "Gato",
};

export const GENDER_LABEL: Record<Gender, string> = {
  MALE: "Macho",
  FEMALE: "Hembra",
  UNKNOWN: "Sin especificar",
};

export const SIZE_LABEL: Record<PetSize, string> = {
  SMALL: "Pequeño",
  MEDIUM: "Mediano",
  LARGE: "Grande",
  X_LARGE: "Muy grande",
};

export const COAT_TYPE_LABEL: Record<CoatType, string> = {
  SHORT: "Corto",
  LONG: "Largo",
};

/** Pesada de la mascota vista por el dueño (GET /pets/<id>/weights/),
 *  la más reciente primero. */
export interface PetWeightRecord {
  id: string;
  weight_kg: string;
  measured_at: string;
  source: "STUDIO_SCALE" | "STAFF" | "CUSTOMER" | "VET" | "IMPORT";
  source_display: string;
}
