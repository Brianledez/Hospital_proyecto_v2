/*
# Create Patient Record on Auth User Creation

## Query Description: 
This migration creates a database trigger that automatically inserts a patient record when a new user signs up through Supabase Auth. This eliminates race conditions between auth user creation and patient record insertion.

## Metadata:
- Schema-Category: Structural
- Impact-Level: High
- Requires-Backup: false
- Reversible: true

## Structure Details:
- Creates function: public.handle_new_user()
- Creates trigger: on_auth_user_created on auth.users
- Trigger fires AFTER INSERT on auth.users

## Security Implications:
- RLS Status: No changes to RLS policies
- Policy Changes: No
- Auth Requirements: Uses SECURITY DEFINER for proper privileges

## Performance Impact:
- Indexes: No changes
- Triggers: One trigger added to auth.users table
- Estimated Impact: Minimal - single row insert per signup
*/

-- Create the trigger function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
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
    'PAT-' || to_char(NOW(), 'YYYYMMDDHH24MISS') || '-' || SUBSTRING(MD5(NEW.id::text), 1, 5),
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

-- Drop existing trigger if it exists (from previous migrations)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
