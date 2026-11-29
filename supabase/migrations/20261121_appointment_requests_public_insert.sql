GRANT INSERT ON TABLE public.appointment_requests TO anon, authenticated;

DO $$
DECLARE
  request_id_sequence TEXT;
BEGIN
  request_id_sequence := pg_get_serial_sequence('public.appointment_requests', 'id');
  IF request_id_sequence IS NOT NULL THEN
    EXECUTE format(
      'GRANT USAGE ON SEQUENCE %s TO anon, authenticated',
      request_id_sequence::regclass
    );
  END IF;
END;
$$;

ALTER TABLE public.appointment_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow pending appointment request submissions"
ON public.appointment_requests;

CREATE POLICY "Allow pending appointment request submissions"
ON public.appointment_requests
FOR INSERT
TO anon, authenticated
WITH CHECK (status = 'pending');
