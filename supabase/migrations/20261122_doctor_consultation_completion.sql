ALTER TABLE public.appointments
ADD COLUMN IF NOT EXISTS consultation_notes TEXT,
ADD COLUMN IF NOT EXISTS blood_pressure TEXT,
ADD COLUMN IF NOT EXISTS heart_rate INTEGER,
ADD COLUMN IF NOT EXISTS temperature NUMERIC(4, 1),
ADD COLUMN IF NOT EXISTS weight NUMERIC(5, 2),
ADD COLUMN IF NOT EXISTS oxygen_saturation INTEGER;

CREATE OR REPLACE FUNCTION public.complete_doctor_appointment(
  p_appointment_id BIGINT,
  p_consultation_notes TEXT,
  p_blood_pressure TEXT DEFAULT NULL,
  p_heart_rate INTEGER DEFAULT NULL,
  p_temperature NUMERIC DEFAULT NULL,
  p_weight NUMERIC DEFAULT NULL,
  p_oxygen_saturation INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  authenticated_doctor_id BIGINT;
  appointment_status TEXT;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para completar una cita';
  END IF;

  SELECT doctor_row.id
  INTO authenticated_doctor_id
  FROM public.doctors AS doctor_row
  WHERE doctor_row.user_id = (SELECT auth.uid())
  LIMIT 1;

  IF authenticated_doctor_id IS NULL THEN
    RAISE EXCEPTION 'No se encontró el perfil del médico';
  END IF;

  IF p_consultation_notes IS NULL OR length(btrim(p_consultation_notes)) = 0 THEN
    RAISE EXCEPTION 'La nota de consulta es obligatoria';
  END IF;

  IF p_heart_rate IS NOT NULL AND p_heart_rate NOT BETWEEN 1 AND 300 THEN
    RAISE EXCEPTION 'La frecuencia cardíaca debe estar entre 1 y 300';
  END IF;

  IF p_temperature IS NOT NULL AND p_temperature NOT BETWEEN 25 AND 45 THEN
    RAISE EXCEPTION 'La temperatura debe estar entre 25 y 45 °C';
  END IF;

  IF p_weight IS NOT NULL AND p_weight NOT BETWEEN 0.1 AND 500 THEN
    RAISE EXCEPTION 'El peso debe estar entre 0.1 y 500 kg';
  END IF;

  IF p_oxygen_saturation IS NOT NULL AND p_oxygen_saturation NOT BETWEEN 0 AND 100 THEN
    RAISE EXCEPTION 'La saturación debe estar entre 0 y 100';
  END IF;

  SELECT appointment_row.status
  INTO appointment_status
  FROM public.appointments AS appointment_row
  WHERE appointment_row.id = p_appointment_id
    AND appointment_row.doctor_id = authenticated_doctor_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'La cita no existe o no está asignada a este médico';
  END IF;

  IF appointment_status <> 'scheduled' THEN
    RAISE EXCEPTION 'Solo se pueden completar citas programadas';
  END IF;

  UPDATE public.appointments
  SET status = 'completed',
      consultation_notes = btrim(p_consultation_notes),
      blood_pressure = NULLIF(btrim(p_blood_pressure), ''),
      heart_rate = p_heart_rate,
      temperature = p_temperature,
      weight = p_weight,
      oxygen_saturation = p_oxygen_saturation
  WHERE id = p_appointment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_doctor_appointment(
  BIGINT, TEXT, TEXT, INTEGER, NUMERIC, NUMERIC, INTEGER
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.complete_doctor_appointment(
  BIGINT, TEXT, TEXT, INTEGER, NUMERIC, NUMERIC, INTEGER
) TO authenticated;
