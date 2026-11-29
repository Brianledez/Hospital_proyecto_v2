GRANT SELECT ON TABLE public.doctor_schedules TO anon, authenticated;

ALTER TABLE public.doctor_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public schedule availability reads"
ON public.doctor_schedules;

CREATE POLICY "Allow public schedule availability reads"
ON public.doctor_schedules
FOR SELECT
TO anon, authenticated
USING (true);
