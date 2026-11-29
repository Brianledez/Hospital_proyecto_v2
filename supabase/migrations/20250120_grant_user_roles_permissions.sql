/*
# Grant SELECT on user_roles to authenticated users

## Query Description: 
This migration grants SELECT permission on the user_roles table to authenticated users, allowing them to check their own role. This is necessary for the admin role check in the application.

## Metadata:
- Schema-Category: Safe
- Impact-Level: Low
- Requires-Backup: false
- Reversible: true

## Structure Details:
- Table: user_roles
- Operation: GRANT SELECT privilege

## Security Implications:
- RLS Status: Enabled
- Policy Changes: No
- Auth Requirements: Users can only read roles (not modify)
- This is safe because RLS policies still control which rows can be seen

## Performance Impact:
- Indexes: No changes
- Triggers: No changes
- Estimated Impact: None - this is a simple permission grant
*/

-- Grant SELECT permission on user_roles to authenticated users
GRANT SELECT ON public.user_roles TO authenticated;

-- Also ensure anon users can't access this table (they shouldn't be able to check roles)
REVOKE SELECT ON public.user_roles FROM anon;
