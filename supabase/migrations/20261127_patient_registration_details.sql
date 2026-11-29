ALTER TABLE public.appointment_requests
ADD COLUMN IF NOT EXISTS patient_second_name TEXT,
ADD COLUMN IF NOT EXISTS patient_second_last_name TEXT,
ADD COLUMN IF NOT EXISTS patient_document_type TEXT,
ADD COLUMN IF NOT EXISTS patient_phone_type TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_phone_type TEXT;

ALTER TABLE public.patients
ADD COLUMN IF NOT EXISTS second_name TEXT,
ADD COLUMN IF NOT EXISTS second_last_name TEXT,
ADD COLUMN IF NOT EXISTS document_type TEXT,
ADD COLUMN IF NOT EXISTS phone_type TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_phone_type TEXT;

CREATE OR REPLACE FUNCTION public.validate_appointment_request_patient_details()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NULLIF(btrim(NEW.patient_name), '') IS NULL
    OR NULLIF(btrim(NEW.patient_second_name), '') IS NULL
    OR NULLIF(btrim(NEW.patient_last_name), '') IS NULL
    OR NULLIF(btrim(NEW.patient_second_last_name), '') IS NULL
    OR NULLIF(btrim(NEW.patient_cedula), '') IS NULL
    OR NULLIF(btrim(NEW.patient_phone), '') IS NULL
    OR NULLIF(btrim(NEW.emergency_contact_phone), '') IS NULL THEN
    RAISE EXCEPTION 'Completa los nombres, apellidos y teléfonos del paciente';
  END IF;

  IF NEW.patient_document_type IS NULL
    OR NEW.patient_document_type NOT IN ('V', 'E') THEN
    RAISE EXCEPTION 'El tipo de documento debe ser V o E';
  END IF;

  IF NEW.patient_phone_type IS NULL
    OR NEW.patient_phone_type NOT IN ('0412', '0424', 'local')
    OR NEW.emergency_contact_phone_type IS NULL
    OR NEW.emergency_contact_phone_type NOT IN ('0412', '0424', 'local') THEN
    RAISE EXCEPTION 'El tipo de línea telefónica no es válido';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_appointment_request_patient_details
ON public.appointment_requests;

CREATE TRIGGER validate_appointment_request_patient_details
BEFORE INSERT ON public.appointment_requests
FOR EACH ROW
EXECUTE FUNCTION public.validate_appointment_request_patient_details();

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

  IF p_scheduled_at IS NULL OR p_scheduled_at <= now() THEN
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
      second_name,
      last_name,
      second_last_name,
      document_type,
      phone,
      phone_type,
      emergency_contact_phone,
      emergency_contact_phone_type,
      email,
      status
    )
    VALUES (
      NULL,
      'PAT-' || replace(gen_random_uuid()::text, '-', ''),
      request_row.patient_cedula,
      request_row.patient_name,
      request_row.patient_second_name,
      request_row.patient_last_name,
      request_row.patient_second_last_name,
      request_row.patient_document_type,
      request_row.patient_phone,
      request_row.patient_phone_type,
      request_row.emergency_contact_phone,
      request_row.emergency_contact_phone_type,
      request_row.patient_email,
      'active'
    )
    RETURNING id INTO patient_record_id;
  ELSE
    UPDATE public.patients
    SET first_name = request_row.patient_name,
        second_name = request_row.patient_second_name,
        last_name = request_row.patient_last_name,
        second_last_name = request_row.patient_second_last_name,
        document_type = request_row.patient_document_type,
        phone = request_row.patient_phone,
        phone_type = request_row.patient_phone_type,
        emergency_contact_phone = request_row.emergency_contact_phone,
        emergency_contact_phone_type = request_row.emergency_contact_phone_type,
        email = request_row.patient_email
    WHERE id = patient_record_id;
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
