ALTER TABLE public.doctors
ADD COLUMN IF NOT EXISTS max_appointments_day INTEGER NOT NULL DEFAULT 12,
ADD COLUMN IF NOT EXISTS max_appointments_night INTEGER NOT NULL DEFAULT 12;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'doctors_max_appointments_day_check'
      AND conrelid = 'public.doctors'::regclass
  ) THEN
    ALTER TABLE public.doctors
    ADD CONSTRAINT doctors_max_appointments_day_check
    CHECK (max_appointments_day BETWEEN 0 AND 1000);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'doctors_max_appointments_night_check'
      AND conrelid = 'public.doctors'::regclass
  ) THEN
    ALTER TABLE public.doctors
    ADD CONSTRAINT doctors_max_appointments_night_check
    CHECK (max_appointments_night BETWEEN 0 AND 1000);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_doctor_appointment_limits(
  p_doctor_id BIGINT,
  p_day_limit INTEGER,
  p_night_limit INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo un administrador puede cambiar los cupos médicos';
  END IF;

  IF p_doctor_id IS NULL
    OR p_day_limit IS NULL
    OR p_night_limit IS NULL
    OR p_day_limit NOT BETWEEN 0 AND 1000
    OR p_night_limit NOT BETWEEN 0 AND 1000 THEN
    RAISE EXCEPTION 'Los cupos deben estar entre 0 y 1000 citas por turno';
  END IF;

  UPDATE public.doctors
  SET max_appointments_day = p_day_limit,
      max_appointments_night = p_night_limit
  WHERE id = p_doctor_id
    AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró un médico activo con ese identificador';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_doctor_appointment_limits(BIGINT, INTEGER, INTEGER)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_set_doctor_appointment_limits(BIGINT, INTEGER, INTEGER)
TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_doctor_daily_appointment_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  local_scheduled_at TIMESTAMP;
  scheduled_shift TEXT;
  daily_limit INTEGER;
  appointments_count INTEGER;
BEGIN
  IF NEW.status <> 'scheduled' OR NEW.doctor_id IS NULL OR NEW.scheduled_at IS NULL THEN
    RETURN NEW;
  END IF;

  local_scheduled_at := NEW.scheduled_at AT TIME ZONE 'America/Caracas';

  SELECT schedule_row.shift
  INTO scheduled_shift
  FROM public.doctor_schedules AS schedule_row
  WHERE schedule_row.doctor_id = NEW.doctor_id
    AND schedule_row.day_of_week = EXTRACT(ISODOW FROM local_scheduled_at)::INTEGER
    AND schedule_row.start_time <= local_scheduled_at::TIME
    AND schedule_row.end_time > local_scheduled_at::TIME
  ORDER BY schedule_row.start_time
  LIMIT 1;

  IF scheduled_shift IS NULL THEN
    RAISE EXCEPTION 'El médico no tiene horario configurado para esa fecha y hora';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'appointment-limit:' || NEW.doctor_id::TEXT || ':' ||
      local_scheduled_at::DATE::TEXT || ':' || scheduled_shift,
      0
    )
  );

  SELECT CASE scheduled_shift
    WHEN 'day' THEN doctor_row.max_appointments_day
    ELSE doctor_row.max_appointments_night
  END
  INTO daily_limit
  FROM public.doctors AS doctor_row
  WHERE doctor_row.id = NEW.doctor_id;

  SELECT count(*)::INTEGER
  INTO appointments_count
  FROM public.appointments AS appointment_row
  WHERE appointment_row.doctor_id = NEW.doctor_id
    AND appointment_row.status = 'scheduled'
    AND (
      appointment_row.scheduled_at AT TIME ZONE 'America/Caracas'
    )::DATE = local_scheduled_at::DATE
    AND (TG_OP = 'INSERT' OR appointment_row.id <> OLD.id)
    AND EXISTS (
      SELECT 1
      FROM public.doctor_schedules AS existing_schedule
      WHERE existing_schedule.doctor_id = appointment_row.doctor_id
        AND existing_schedule.day_of_week = EXTRACT(
          ISODOW FROM appointment_row.scheduled_at AT TIME ZONE 'America/Caracas'
        )::INTEGER
        AND existing_schedule.shift = scheduled_shift
        AND existing_schedule.start_time <= (
          appointment_row.scheduled_at AT TIME ZONE 'America/Caracas'
        )::TIME
        AND existing_schedule.end_time > (
          appointment_row.scheduled_at AT TIME ZONE 'America/Caracas'
        )::TIME
    );

  IF appointments_count >= COALESCE(daily_limit, 12) THEN
    RAISE EXCEPTION 'El médico ya alcanzó el límite de citas del turno %. Ofrece otro turno o fecha', scheduled_shift;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_doctor_daily_appointment_limit
ON public.appointments;

CREATE TRIGGER enforce_doctor_daily_appointment_limit
BEFORE INSERT OR UPDATE OF doctor_id, scheduled_at, status
ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.enforce_doctor_daily_appointment_limit();

REVOKE ALL ON FUNCTION public.enforce_doctor_daily_appointment_limit()
FROM PUBLIC, anon, authenticated;
