CREATE OR REPLACE FUNCTION public.assign_doctor_role_on_doctor_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'doctor')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
