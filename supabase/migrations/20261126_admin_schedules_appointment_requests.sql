ALTER TABLE public.appointment_requests
ALTER COLUMN doctor_id DROP NOT NULL;

ALTER TABLE public.appointment_requests
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

DROP FUNCTION IF EXISTS public.review_appointment_request(BIGINT, TEXT);

CREATE OR REPLACE FUNCTION public.schedule_appointment_request(
  p_request_id BIGINT,
  p_doctor_id BIGINT,
  p_scheduled_at TIMESTAMPTZ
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
  local_scheduled_at TIMESTAMP;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo un administrador puede agendar solicitudes';
  END IF;

  IF p_scheduled_at IS NULL THEN
    RAISE EXCEPTION 'La fecha y hora son obligatorias';
  END IF;

  IF p_scheduled_at <= now() THEN
    RAISE EXCEPTION 'La fecha y hora de la cita deben ser futuras';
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

  IF NOT EXISTS (
    SELECT 1
    FROM public.doctors AS doctor_row
    WHERE doctor_row.id = p_doctor_id
      AND doctor_row.specialty_id = request_row.specialty_id
      AND doctor_row.status = 'active'
  ) THEN
    RAISE EXCEPTION 'El médico no está activo o no corresponde a la especialidad';
  END IF;

  local_scheduled_at := p_scheduled_at AT TIME ZONE 'America/Caracas';

  IF NOT EXISTS (
    SELECT 1
    FROM public.doctor_schedules AS schedule_row
    WHERE schedule_row.doctor_id = p_doctor_id
      AND schedule_row.shift = request_row.shift
      AND schedule_row.day_of_week = EXTRACT(ISODOW FROM local_scheduled_at)::INTEGER
      AND schedule_row.start_time <= local_scheduled_at::TIME
      AND schedule_row.end_time > local_scheduled_at::TIME
  ) THEN
    RAISE EXCEPTION 'El médico no tiene disponibilidad para ese día y hora';
  END IF;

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
    status,
    has_medical_history
  )
  VALUES (
    patient_record_id,
    p_doctor_id,
    request_row.specialty_id,
    p_scheduled_at,
    'scheduled',
    request_row.has_medical_history
  )
  RETURNING id INTO created_appointment_id;

  UPDATE public.appointment_requests
  SET doctor_id = p_doctor_id,
      requested_date = local_scheduled_at::DATE,
      requested_time = local_scheduled_at::TIME,
      status = 'approved',
      approved_by = (SELECT auth.uid()),
      approved_at = now(),
      rejection_reason = NULL
  WHERE id = p_request_id;

  RETURN created_appointment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_appointment_request(
  p_request_id BIGINT,
  p_reason TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  request_status TEXT;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo un administrador puede revisar solicitudes';
  END IF;

  IF p_reason IS NULL OR length(btrim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Debes indicar el motivo del rechazo';
  END IF;

  IF length(btrim(p_reason)) > 1000 THEN
    RAISE EXCEPTION 'El motivo del rechazo no puede superar 1000 caracteres';
  END IF;

  SELECT status
  INTO request_status
  FROM public.appointment_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró la solicitud';
  END IF;

  IF request_status <> 'pending' THEN
    RAISE EXCEPTION 'La solicitud ya fue revisada';
  END IF;

  UPDATE public.appointment_requests
  SET status = 'rejected',
      rejection_reason = btrim(p_reason),
      approved_by = (SELECT auth.uid()),
      approved_at = now()
  WHERE id = p_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.schedule_appointment_request(BIGINT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.schedule_appointment_request(BIGINT, BIGINT, TIMESTAMPTZ) TO authenticated;

REVOKE ALL ON FUNCTION public.reject_appointment_request(BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_appointment_request(BIGINT, TEXT) TO authenticated;

DROP FUNCTION IF EXISTS public.get_appointment_request_status(UUID);

CREATE FUNCTION public.get_appointment_request_status(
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
  rejection_reason TEXT,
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
    request_row.rejection_reason,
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
