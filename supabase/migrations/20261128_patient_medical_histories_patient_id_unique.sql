CREATE UNIQUE INDEX IF NOT EXISTS patient_medical_histories_patient_id_unique_idx
ON public.patient_medical_histories (patient_id);
