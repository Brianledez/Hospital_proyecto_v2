ALTER TABLE public.appointment_requests
ADD COLUMN IF NOT EXISTS has_medical_history BOOLEAN NOT NULL DEFAULT false;
