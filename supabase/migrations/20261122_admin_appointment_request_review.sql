GRANT SELECT ON TABLE public.appointment_requests TO authenticated;

ALTER TABLE public.appointment_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view appointment requests"
ON public.appointment_requests;

CREATE POLICY "Admins can view appointment requests"
ON public.appointment_requests
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  )
);

CREATE OR REPLACE FUNCTION public.review_appointment_request(
  p_request_id BIGINT,
  p_decision TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  request_row public.appointment_requests%ROWTYPE;
  patient_record_id BIGINT;
  created_appointment_id BIGINT;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo un administrador puede revisar solicitudes';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decisión no válida';
  END IF;

  SELECT *
  INTO request_row
  FROM public.appointment_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró la solicitud';
  END IF;

  IF request_row.status <> 'pending' THEN
    RAISE EXCEPTION 'La solicitud ya fue revisada';
  END IF;

  IF p_decision = 'approved' THEN
    SELECT id
    INTO patient_record_id
    FROM public.patients
    WHERE cedula = request_row.patient_cedula
    ORDER BY id
    LIMIT 1;

    IF patient_record_id IS NULL THEN
      INSERT INTO public.patients (
        user_id,
        patient_code,
        cedula,
        first_name,
        last_name,
        phone,
        email,
        status
      )
      VALUES (
        NULL,
        'PAT-' || replace(gen_random_uuid()::text, '-', ''),
        request_row.patient_cedula,
        request_row.patient_name,
        request_row.patient_last_name,
        request_row.patient_phone,
        request_row.patient_email,
        'active'
      )
      RETURNING id INTO patient_record_id;
    END IF;

    INSERT INTO public.appointments (
      patient_id,
      doctor_id,
      specialty_id,
      scheduled_at,
      status
    )
    VALUES (
      patient_record_id,
      request_row.doctor_id,
      request_row.specialty_id,
      (request_row.requested_date + request_row.requested_time) AT TIME ZONE 'America/Caracas',
      'scheduled'
    )
    RETURNING id INTO created_appointment_id;
  END IF;

  UPDATE public.appointment_requests
  SET status = p_decision,
      approved_by = (SELECT auth.uid()),
      approved_at = now()
  WHERE id = p_request_id;

  RETURN created_appointment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_appointment_request(BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_appointment_request(BIGINT, TEXT) TO authenticated;
