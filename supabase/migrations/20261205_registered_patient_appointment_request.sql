CREATE OR REPLACE FUNCTION public.create_registered_patient_appointment_request(
  p_patient_cedula TEXT,
  p_patient_email TEXT,
  p_specialty_id BIGINT,
  p_shift TEXT,
  p_requested_date DATE,
  p_requested_time TIME,
  p_tracking_token UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  patient_row public.patients%ROWTYPE;
  has_existing_history BOOLEAN;
BEGIN
  IF NULLIF(btrim(p_patient_cedula), '') IS NULL
    OR NULLIF(btrim(p_patient_email), '') IS NULL
    OR p_specialty_id IS NULL
    OR p_shift IS NULL
    OR p_shift NOT IN ('day', 'night')
    OR p_requested_date IS NULL
    OR p_requested_time IS NULL
    OR p_tracking_token IS NULL THEN
    RAISE EXCEPTION 'Ingresa cédula, correo y los datos del horario seleccionado';
  END IF;

  IF (p_requested_date + p_requested_time) AT TIME ZONE 'America/Caracas' <= now() THEN
    RAISE EXCEPTION 'La fecha y hora seleccionadas ya pasaron';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.specialties AS specialty_row
    WHERE specialty_row.id = p_specialty_id
      AND specialty_row.status = 'active'
  ) THEN
    RAISE EXCEPTION 'La especialidad seleccionada no está disponible';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.doctors AS doctor_row
    JOIN public.doctor_schedules AS schedule_row
      ON schedule_row.doctor_id = doctor_row.id
    WHERE doctor_row.specialty_id = p_specialty_id
      AND doctor_row.status = 'active'
      AND schedule_row.shift = p_shift
      AND schedule_row.day_of_week = EXTRACT(ISODOW FROM p_requested_date)::INTEGER
      AND schedule_row.start_time <= p_requested_time
      AND schedule_row.end_time > p_requested_time
  ) THEN
    RAISE EXCEPTION 'No hay horario disponible para la especialidad en la fecha seleccionada';
  END IF;

  SELECT *
  INTO patient_row
  FROM public.patients
  WHERE btrim(patients.cedula) = btrim(p_patient_cedula)
    AND pg_catalog.lower(btrim(patients.email)) = pg_catalog.lower(btrim(p_patient_email))
    AND patients.status = 'active'
  ORDER BY patients.id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No encontramos un paciente activo con esa cédula y correo. Verifica los datos o completa el registro como paciente nuevo';
  END IF;

  IF NULLIF(btrim(patient_row.first_name), '') IS NULL
    OR NULLIF(btrim(patient_row.second_name), '') IS NULL
    OR NULLIF(btrim(patient_row.last_name), '') IS NULL
    OR NULLIF(btrim(patient_row.second_last_name), '') IS NULL
    OR NULLIF(btrim(patient_row.phone), '') IS NULL
    OR NULLIF(btrim(patient_row.emergency_contact_phone), '') IS NULL
    OR patient_row.document_type IS NULL
    OR patient_row.document_type NOT IN ('V', 'E')
    OR patient_row.phone_type IS NULL
    OR patient_row.phone_type NOT IN ('0412', '0424', 'local')
    OR patient_row.emergency_contact_phone_type IS NULL
    OR patient_row.emergency_contact_phone_type NOT IN ('0412', '0424', 'local') THEN
    RAISE EXCEPTION 'El registro del paciente está incompleto. Contacta al hospital para actualizar sus datos antes de solicitar otra cita';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.patient_medical_histories AS history_row
    WHERE history_row.patient_id = patient_row.id
  )
  INTO has_existing_history;

  INSERT INTO public.appointment_requests (
    patient_name,
    patient_second_name,
    patient_last_name,
    patient_second_last_name,
    patient_document_type,
    patient_cedula,
    patient_phone,
    patient_phone_type,
    emergency_contact_phone,
    emergency_contact_phone_type,
    patient_email,
    specialty_id,
    shift,
    requested_date,
    requested_time,
    has_medical_history,
    status,
    tracking_token
  )
  VALUES (
    patient_row.first_name,
    patient_row.second_name,
    patient_row.last_name,
    patient_row.second_last_name,
    patient_row.document_type,
    patient_row.cedula,
    patient_row.phone,
    patient_row.phone_type,
    patient_row.emergency_contact_phone,
    patient_row.emergency_contact_phone_type,
    patient_row.email,
    p_specialty_id,
    p_shift,
    p_requested_date,
    p_requested_time,
    has_existing_history,
    'pending',
    p_tracking_token
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_registered_patient_appointment_request(
  TEXT, TEXT, BIGINT, TEXT, DATE, TIME, UUID
)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_registered_patient_appointment_request(
  TEXT, TEXT, BIGINT, TEXT, DATE, TIME, UUID
)
TO anon, authenticated;
