DROP FUNCTION IF EXISTS public.create_admin_appointment(BIGINT, BIGINT, BIGINT, TIMESTAMPTZ);

CREATE OR REPLACE FUNCTION public.create_admin_appointment(
  p_patient_first_name TEXT,
  p_patient_second_name TEXT,
  p_patient_last_name TEXT,
  p_patient_second_last_name TEXT,
  p_patient_document_type TEXT,
  p_patient_cedula TEXT,
  p_patient_phone TEXT,
  p_patient_phone_type TEXT,
  p_emergency_contact_phone TEXT,
  p_emergency_contact_phone_type TEXT,
  p_patient_email TEXT,
  p_has_medical_history BOOLEAN,
  p_doctor_id BIGINT,
  p_specialty_id BIGINT,
  p_scheduled_at TIMESTAMPTZ
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  local_scheduled_at TIMESTAMP;
  patient_record_id BIGINT;
  patient_record_status TEXT;
  patient_document_type TEXT;
  created_appointment_id BIGINT;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo un administrador puede crear citas manuales';
  END IF;

  IF NULLIF(btrim(p_patient_first_name), '') IS NULL
    OR NULLIF(btrim(p_patient_second_name), '') IS NULL
    OR NULLIF(btrim(p_patient_last_name), '') IS NULL
    OR NULLIF(btrim(p_patient_second_last_name), '') IS NULL
    OR NULLIF(btrim(p_patient_cedula), '') IS NULL
    OR NULLIF(btrim(p_patient_phone), '') IS NULL
    OR NULLIF(btrim(p_emergency_contact_phone), '') IS NULL
    OR NULLIF(btrim(p_patient_email), '') IS NULL
    OR p_patient_document_type IS NULL
    OR p_patient_phone_type IS NULL
    OR p_emergency_contact_phone_type IS NULL
    OR p_has_medical_history IS NULL
    OR p_doctor_id IS NULL
    OR p_specialty_id IS NULL
    OR p_scheduled_at IS NULL THEN
    RAISE EXCEPTION 'Completa todos los datos del paciente y de la cita';
  END IF;

  IF p_patient_document_type NOT IN ('V', 'E') THEN
    RAISE EXCEPTION 'El tipo de documento debe ser V o E';
  END IF;

  IF p_patient_phone_type NOT IN ('0412', '0424', 'local')
    OR p_emergency_contact_phone_type NOT IN ('0412', '0424', 'local') THEN
    RAISE EXCEPTION 'El tipo de línea telefónica no es válido';
  END IF;

  IF p_scheduled_at <= now() THEN
    RAISE EXCEPTION 'La fecha y hora de la cita deben ser futuras';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.doctors AS doctor_row
    WHERE doctor_row.id = p_doctor_id
      AND doctor_row.specialty_id = p_specialty_id
      AND doctor_row.status = 'active'
  ) THEN
    RAISE EXCEPTION 'El médico no está activo o no corresponde a la especialidad';
  END IF;

  local_scheduled_at := p_scheduled_at AT TIME ZONE 'America/Caracas';

  IF NOT EXISTS (
    SELECT 1
    FROM public.doctor_schedules AS schedule_row
    WHERE schedule_row.doctor_id = p_doctor_id
      AND schedule_row.day_of_week = EXTRACT(ISODOW FROM local_scheduled_at)::INTEGER
      AND schedule_row.start_time <= local_scheduled_at::TIME
      AND schedule_row.end_time >= local_scheduled_at::TIME + INTERVAL '30 minutes'
  ) THEN
    RAISE EXCEPTION 'El médico no tiene horario disponible para ese día y hora';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('patient:' || btrim(p_patient_cedula), 0)
  );

  SELECT patient_row.id, patient_row.status, patient_row.document_type
  INTO patient_record_id, patient_record_status, patient_document_type
  FROM public.patients AS patient_row
  WHERE patient_row.cedula = btrim(p_patient_cedula)
  ORDER BY patient_row.id
  LIMIT 1
  FOR UPDATE;

  IF patient_record_id IS NOT NULL THEN
    IF patient_record_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'El paciente ya existe, pero está inactivo';
    END IF;

    IF patient_document_type IS NOT NULL
      AND patient_document_type <> p_patient_document_type THEN
      RAISE EXCEPTION 'La cédula ya está registrada con otro tipo de documento';
    END IF;

    UPDATE public.patients
    SET first_name = btrim(p_patient_first_name),
        second_name = btrim(p_patient_second_name),
        last_name = btrim(p_patient_last_name),
        second_last_name = btrim(p_patient_second_last_name),
        document_type = p_patient_document_type,
        phone = btrim(p_patient_phone),
        phone_type = p_patient_phone_type,
        emergency_contact_phone = btrim(p_emergency_contact_phone),
        emergency_contact_phone_type = p_emergency_contact_phone_type,
        email = btrim(p_patient_email)
    WHERE id = patient_record_id;
  ELSE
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
      'PAT-' || pg_catalog.replace(pg_catalog.gen_random_uuid()::TEXT, '-', ''),
      btrim(p_patient_cedula),
      btrim(p_patient_first_name),
      btrim(p_patient_second_name),
      btrim(p_patient_last_name),
      btrim(p_patient_second_last_name),
      p_patient_document_type,
      btrim(p_patient_phone),
      p_patient_phone_type,
      btrim(p_emergency_contact_phone),
      p_emergency_contact_phone_type,
      btrim(p_patient_email),
      'active'
    )
    RETURNING id INTO patient_record_id;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(p_doctor_id);

  IF EXISTS (
    SELECT 1
    FROM public.appointments AS appointment_row
    WHERE appointment_row.status = 'scheduled'
      AND (
        appointment_row.doctor_id = p_doctor_id
        OR appointment_row.patient_id = patient_record_id
      )
      AND appointment_row.scheduled_at < p_scheduled_at + INTERVAL '30 minutes'
      AND appointment_row.scheduled_at
        + pg_catalog.make_interval(mins => COALESCE(appointment_row.duration_min, 30))
        > p_scheduled_at
  ) THEN
    RAISE EXCEPTION 'El horario se acaba de ocupar para el médico o el paciente. Selecciona otro horario';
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
    p_specialty_id,
    p_scheduled_at,
    'scheduled',
    p_has_medical_history
  )
  RETURNING id INTO created_appointment_id;

  RETURN created_appointment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_admin_appointment(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BIGINT, BIGINT, TIMESTAMPTZ
)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_admin_appointment(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BIGINT, BIGINT, TIMESTAMPTZ
)
TO authenticated;
