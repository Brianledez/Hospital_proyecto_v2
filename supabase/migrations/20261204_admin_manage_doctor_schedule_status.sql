CREATE OR REPLACE FUNCTION public.admin_add_doctor_schedule(
  p_doctor_id BIGINT,
  p_day_of_week INTEGER,
  p_shift TEXT,
  p_start_time TIME,
  p_end_time TIME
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
    RAISE EXCEPTION 'Solo un administrador puede agregar horarios médicos';
  END IF;

  IF p_doctor_id IS NULL
    OR p_day_of_week IS NULL
    OR p_day_of_week NOT BETWEEN 1 AND 7
    OR p_shift IS NULL
    OR p_shift NOT IN ('day', 'night')
    OR p_start_time IS NULL
    OR p_end_time IS NULL
    OR p_start_time >= p_end_time THEN
    RAISE EXCEPTION 'El día, turno y rango horario no son válidos';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.doctors
    WHERE id = p_doctor_id
  ) THEN
    RAISE EXCEPTION 'No se encontró el médico seleccionado';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'doctor-schedule:' || p_doctor_id::TEXT || ':' ||
      p_day_of_week::TEXT,
      0
    )
  );

  IF EXISTS (
    SELECT 1
    FROM public.doctor_schedules AS schedule_row
    WHERE schedule_row.doctor_id = p_doctor_id
      AND schedule_row.day_of_week = p_day_of_week
      AND schedule_row.start_time < p_end_time
      AND schedule_row.end_time > p_start_time
  ) THEN
    RAISE EXCEPTION 'El horario se cruza con otro horario del médico para ese día';
  END IF;

  INSERT INTO public.doctor_schedules (
    doctor_id,
    day_of_week,
    shift,
    start_time,
    end_time
  )
  VALUES (
    p_doctor_id,
    p_day_of_week,
    p_shift,
    p_start_time,
    p_end_time
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_doctor_status(
  p_doctor_id BIGINT,
  p_status TEXT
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
    RAISE EXCEPTION 'Solo un administrador puede cambiar el estado de un médico';
  END IF;

  IF p_doctor_id IS NULL
    OR p_status IS NULL
    OR p_status NOT IN ('active', 'inactive') THEN
    RAISE EXCEPTION 'El médico o el estado indicado no son válidos';
  END IF;

  UPDATE public.doctors
  SET status = p_status
  WHERE id = p_doctor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró el médico seleccionado';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_add_doctor_schedule(BIGINT, INTEGER, TEXT, TIME, TIME)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_doctor_schedule(BIGINT, INTEGER, TEXT, TIME, TIME)
TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_doctor_status(BIGINT, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_doctor_status(BIGINT, TEXT)
TO authenticated;
