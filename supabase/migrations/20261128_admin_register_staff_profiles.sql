CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.raw_user_meta_data->>'role' IN ('doctor', 'admin') THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.patients (
    user_id,
    patient_code,
    cedula,
    first_name,
    last_name,
    phone,
    email,
    status
  )
  VALUES (
    NEW.id,
    'PAT-' || pg_catalog.to_char(pg_catalog.now(), 'YYYYMMDDHH24MISS')
      || '-' || pg_catalog.substring(pg_catalog.md5(NEW.id::TEXT), 1, 5),
    COALESCE(NEW.raw_user_meta_data->>'cedula', ''),
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    NEW.email,
    'active'
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_register_staff_profile(
  p_user_id UUID,
  p_role TEXT,
  p_first_name TEXT,
  p_last_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_license_number TEXT,
  p_specialty_id BIGINT,
  p_department_id BIGINT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  profile_role_id public.roles.id%TYPE;
  profile_exists BOOLEAN;
  doctor_exists BOOLEAN;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())
      AND user_roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Solo un administrador puede crear perfiles de personal';
  END IF;

  IF p_user_id IS NULL
    OR p_role IS NULL
    OR p_role NOT IN ('doctor', 'admin')
    OR NULLIF(btrim(p_first_name), '') IS NULL
    OR NULLIF(btrim(p_last_name), '') IS NULL
    OR NULLIF(btrim(p_email), '') IS NULL THEN
    RAISE EXCEPTION 'Los datos del usuario están incompletos o no son válidos';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users AS auth_user
    WHERE auth_user.id = p_user_id
      AND pg_catalog.lower(auth_user.email) = pg_catalog.lower(btrim(p_email))
  ) THEN
    RAISE EXCEPTION 'La cuenta de acceso no existe o su correo no coincide';
  END IF;

  IF p_role = 'doctor' AND (
    NULLIF(btrim(p_phone), '') IS NULL
    OR NULLIF(btrim(p_license_number), '') IS NULL
    OR p_specialty_id IS NULL
  ) THEN
    RAISE EXCEPTION 'El perfil del médico requiere teléfono, licencia y especialidad';
  END IF;

  IF p_role = 'doctor' AND NOT EXISTS (
    SELECT 1
    FROM public.specialties AS specialty_row
    WHERE specialty_row.id = p_specialty_id
      AND specialty_row.status = 'active'
  ) THEN
    RAISE EXCEPTION 'La especialidad no existe o no está activa';
  END IF;

  SELECT roles.id
  INTO profile_role_id
  FROM public.roles
  WHERE roles.slug = p_role;

  IF profile_role_id IS NULL THEN
    RAISE EXCEPTION 'No está configurado el perfil para el rol %', p_role;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::TEXT, 0)
  );

  IF p_role = 'doctor' THEN
    DELETE FROM public.user_roles
    WHERE user_roles.user_id = p_user_id
      AND user_roles.role <> 'doctor';

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_roles.user_id = p_user_id
        AND user_roles.role = 'doctor'
    ) THEN
      INSERT INTO public.user_roles (user_id, role)
      VALUES (p_user_id, 'doctor');
    END IF;
  ELSE
    DELETE FROM public.user_roles
    WHERE user_roles.user_id = p_user_id
      AND user_roles.role <> 'admin';

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_roles.user_id = p_user_id
        AND user_roles.role = 'admin'
    ) THEN
      INSERT INTO public.user_roles (user_id, role)
      VALUES (p_user_id, 'admin');
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles
    WHERE user_profiles.id = p_user_id
  )
  INTO profile_exists;

  IF profile_exists THEN
    UPDATE public.user_profiles
    SET role_id = profile_role_id,
        full_name = btrim(p_first_name) || ' ' || btrim(p_last_name),
        username = pg_catalog.split_part(pg_catalog.lower(btrim(p_email)), '@', 1),
        status = 'active'
    WHERE id = p_user_id;
  ELSE
    INSERT INTO public.user_profiles (
      id,
      role_id,
      full_name,
      username,
      status
    )
    VALUES (
      p_user_id,
      profile_role_id,
      btrim(p_first_name) || ' ' || btrim(p_last_name),
      pg_catalog.split_part(pg_catalog.lower(btrim(p_email)), '@', 1),
      'active'
    );
  END IF;

  IF p_role = 'doctor' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.doctors
      WHERE doctors.user_id = p_user_id
    )
    INTO doctor_exists;

    IF doctor_exists THEN
      UPDATE public.doctors
      SET first_name = btrim(p_first_name),
          last_name = btrim(p_last_name),
          email = pg_catalog.lower(btrim(p_email)),
          phone = btrim(p_phone),
          license_number = btrim(p_license_number),
          specialty_id = p_specialty_id,
          department_id = p_department_id,
          status = 'active'
      WHERE doctors.user_id = p_user_id;
    ELSE
      INSERT INTO public.doctors (
        user_id,
        first_name,
        last_name,
        email,
        phone,
        license_number,
        specialty_id,
        department_id,
        status
      )
      VALUES (
        p_user_id,
        btrim(p_first_name),
        btrim(p_last_name),
        pg_catalog.lower(btrim(p_email)),
        btrim(p_phone),
        btrim(p_license_number),
        p_specialty_id,
        p_department_id,
        'active'
      );
    END IF;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_register_staff_profile(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, BIGINT
)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_register_staff_profile(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, BIGINT
)
TO authenticated;
