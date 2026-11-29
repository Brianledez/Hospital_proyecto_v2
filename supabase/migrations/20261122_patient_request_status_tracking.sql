ALTER TABLE public.appointment_requests
ADD COLUMN IF NOT EXISTS tracking_token UUID DEFAULT gen_random_uuid();

UPDATE public.appointment_requests
SET tracking_token = gen_random_uuid()
WHERE tracking_token IS NULL;

ALTER TABLE public.appointment_requests
ALTER COLUMN tracking_token SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS appointment_requests_tracking_token_key
ON public.appointment_requests (tracking_token);

CREATE OR REPLACE FUNCTION public.get_appointment_request_status(
  p_tracking_token UUID
)
RETURNS TABLE (
  request_id BIGINT,
  status TEXT,
  requested_date DATE,
  requested_time TIME,
  shift TEXT,
  has_medical_history BOOLEAN,
  specialty_name TEXT,
  doctor_name TEXT,
  approved_at TIMESTAMPTZ
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    request_row.id,
    request_row.status::text,
    request_row.requested_date,
    request_row.requested_time,
    request_row.shift::text,
    request_row.has_medical_history,
    specialty_row.name,
    CASE
      WHEN doctor_row.id IS NULL THEN NULL
      ELSE 'Dr. ' || doctor_row.first_name || ' ' || doctor_row.last_name
    END,
    request_row.approved_at
  FROM public.appointment_requests AS request_row
  LEFT JOIN public.specialties AS specialty_row
    ON specialty_row.id = request_row.specialty_id
  LEFT JOIN public.doctors AS doctor_row
    ON doctor_row.id = request_row.doctor_id
  WHERE request_row.tracking_token = p_tracking_token;
$$;

REVOKE ALL ON FUNCTION public.get_appointment_request_status(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_appointment_request_status(UUID) TO anon, authenticated;
