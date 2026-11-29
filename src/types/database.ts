export interface Specialty {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  status: string;
}

export interface Doctor {
  id: number;
  specialty_id: number;
  department_id: number | null;
  license_number: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  status: string;
}

export interface Patient {
  id: number;
  user_id: string | null;
  patient_code: string;
  cedula: string;
  document_type: 'V' | 'E' | null;
  first_name: string;
  second_name: string | null;
  last_name: string;
  second_last_name: string | null;
  dob: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  blood_group: string | null;
  allergies: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  phone_type: string | null;
  emergency_contact_phone_type: string | null;
  status: string;
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  specialty_id: number;
  scheduled_at: string;
  duration_min: number;
  status: string;
  reason: string | null;
  notes: string | null;
  referral_number: string | null;
}

export interface PatientFormData {
  first_name: string;
  last_name: string;
  cedula: string;
  phone: string;
}
