CREATE OR REPLACE FUNCTION public.create_admin_appointment(
  p_patient_id BIGINT,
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

  IF p_patient_id IS NULL OR p_doctor_id IS NULL OR p_specialty_id IS NULL OR p_scheduled_at IS NULL THEN
    RAISE EXCEPTION 'Completa paciente, especialidad, médico, fecha y hora';
  END IF;

  IF p_scheduled_at <= now() THEN
    RAISE EXCEPTION 'La fecha y hora de la cita deben ser futuras';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.patients AS patient_row
    WHERE patient_row.id = p_patient_id
      AND patient_row.status = 'active'
  ) THEN
    RAISE EXCEPTION 'El paciente no existe o no está activo';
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

  PERFORM pg_catalog.pg_advisory_xact_lock(p_doctor_id);

  IF EXISTS (
    SELECT 1
    FROM public.appointments AS appointment_row
    WHERE appointment_row.doctor_id = p_doctor_id
      AND appointment_row.status = 'scheduled'
      AND appointment_row.scheduled_at < p_scheduled_at + INTERVAL '30 minutes'
      AND appointment_row.scheduled_at
        + pg_catalog.make_interval(mins => COALESCE(appointment_row.duration_min, 30))
        > p_scheduled_at
  ) THEN
    RAISE EXCEPTION 'El horario se acaba de ocupar. Selecciona otro horario disponible';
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
    p_patient_id,
    p_doctor_id,
    p_specialty_id,
    p_scheduled_at,
    'scheduled',
    true
  )
  RETURNING id INTO created_appointment_id;

  RETURN created_appointment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_admin_appointment(BIGINT, BIGINT, BIGINT, TIMESTAMPTZ)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_admin_appointment(BIGINT, BIGINT, BIGINT, TIMESTAMPTZ)
TO authenticated;
