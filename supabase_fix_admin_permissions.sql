-- ============================================================================
-- VISTORA — FIX SUPABASE 403 AUTHORIZATION, GRANTS, AND RLS POLICIES
-- ============================================================================
-- Migration File: supabase_fix_admin_permissions.sql
-- Execute manually in Supabase Dashboard -> SQL Editor -> New Query.
-- Safe & idempotent: dynamically grants EXECUTE on existing public functions so
-- it will not roll back if an optional RPC signature is absent.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXPLICIT POSTGRESQL GRANTS FOR POSTGREST (`authenticated` / `anon`)
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;

-- Dynamically grant EXECUTE on all functions in public schema to authenticated
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT n.nspname AS schema_name,
           p.proname AS func_name,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p')
  LOOP
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated;',
      fn.schema_name, fn.func_name, fn.args
    );
  END LOOP;
END
$$;


-- ----------------------------------------------------------------------------
-- 2. VERIFY & SYNC RBAC FUNCTIONS, ROLES, AND PERMISSIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
    JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
    WHERE p.id = auth.uid()
      AND p.account_type::TEXT = 'admin'
      AND p.is_active = TRUE
      AND r.slug = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
    JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
    WHERE p.id = auth.uid()
      AND p.account_type::TEXT = 'admin'
      AND p.is_active = TRUE
      AND r.slug IN ('super_admin', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(target_resource TEXT, target_action TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN public.is_super_admin() THEN TRUE
    ELSE EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
      JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
      JOIN public.role_permissions rp ON rp.role_id = r.id
      JOIN public.permissions perm ON perm.id = rp.permission_id
      WHERE p.id = auth.uid()
        AND p.is_active = TRUE
        AND p.account_type::TEXT IN ('admin', 'staff')
        AND perm.resource = target_resource
        AND perm.action::TEXT = target_action
    )
  END;
$$;

GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT, TEXT) TO authenticated;

INSERT INTO public.roles (slug, name, description, is_system, is_active)
VALUES
  ('super_admin', 'Super Admin', 'Unrestricted administrative and RBAC control over VISTORA', TRUE, TRUE),
  ('admin', 'Admin', 'Store operations administrator with configurable permissions', TRUE, TRUE)
ON CONFLICT (slug) DO UPDATE SET is_active = TRUE;

INSERT INTO public.permissions (resource, action, description)
VALUES
  ('categories', 'read', 'View categories and subcategories'),
  ('categories', 'create', 'Create categories'),
  ('categories', 'update', 'Edit categories and display order'),
  ('categories', 'delete', 'Delete categories'),
  ('notifications', 'read', 'View admin notifications'),
  ('notifications', 'create', 'Create admin notifications'),
  ('notifications', 'update', 'Mark notifications as read')
ON CONFLICT (resource, action) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.slug = 'super_admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.slug = 'admin'
  AND p.resource <> 'admins'
ON CONFLICT DO NOTHING;


-- ----------------------------------------------------------------------------
-- 3. FIX `public.categories` RLS POLICIES (NO RLS BYPASS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active categories" ON public.categories;
DROP POLICY IF EXISTS "Categories read" ON public.categories;
DROP POLICY IF EXISTS "Categories insert" ON public.categories;
DROP POLICY IF EXISTS "Categories update" ON public.categories;
DROP POLICY IF EXISTS "Categories delete" ON public.categories;

CREATE POLICY "Categories read" ON public.categories
  FOR SELECT
  USING (public.has_permission('categories', 'read'));

CREATE POLICY "Categories insert" ON public.categories
  FOR INSERT
  WITH CHECK (public.has_permission('categories', 'create'));

CREATE POLICY "Categories update" ON public.categories
  FOR UPDATE
  USING (public.has_permission('categories', 'update'))
  WITH CHECK (public.has_permission('categories', 'update'));

CREATE POLICY "Categories delete" ON public.categories
  FOR DELETE
  USING (public.has_permission('categories', 'delete'));


-- ----------------------------------------------------------------------------
-- 4. FIX `public.admin_notifications` RLS POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Notifications read" ON public.admin_notifications;
DROP POLICY IF EXISTS "Notifications insert" ON public.admin_notifications;
DROP POLICY IF EXISTS "Notifications update read state" ON public.admin_notifications;

CREATE POLICY "Notifications read" ON public.admin_notifications
  FOR SELECT
  USING (
    public.has_permission('notifications', 'read')
    AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid())
  );

CREATE POLICY "Notifications insert" ON public.admin_notifications
  FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR public.has_permission('notifications', 'create')
    OR public.has_permission('notifications', 'update')
  );

CREATE POLICY "Notifications update read state" ON public.admin_notifications
  FOR UPDATE
  USING (
    public.has_permission('notifications', 'update')
    AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid())
  )
  WITH CHECK (
    public.has_permission('notifications', 'update')
    AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid())
  );


-- ----------------------------------------------------------------------------
-- 5. ENSURE `category-images` STORAGE BUCKET & OBJECT POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'category-images',
  'category-images',
  TRUE,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admin manage category images" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload category images" ON storage.objects;
DROP POLICY IF EXISTS "Admin update category images" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete category images" ON storage.objects;

CREATE POLICY "Admin upload category images" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'category-images'
    AND (public.has_permission('categories', 'create') OR public.has_permission('categories', 'update'))
  );

CREATE POLICY "Admin update category images" ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'category-images' AND public.has_permission('categories', 'update'))
  WITH CHECK (bucket_id = 'category-images' AND public.has_permission('categories', 'update'));

CREATE POLICY "Admin delete category images" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'category-images'
    AND (public.has_permission('categories', 'delete') OR public.has_permission('categories', 'update'))
  );


-- ----------------------------------------------------------------------------
-- 6. VERIFICATION QUERIES (CHECK THESE OUTPUTS IN SQL EDITOR)
-- ----------------------------------------------------------------------------
SELECT grantee, table_name, privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND grantee = 'authenticated'
  AND table_name IN ('categories', 'admin_notifications')
ORDER BY table_name, privilege_type;

SELECT
  u.email AS auth_email,
  p.account_type,
  p.is_active AS profile_active,
  r.slug AS role_slug,
  ur.is_active AS user_role_active
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
LEFT JOIN public.user_roles ur ON ur.user_id = p.id
LEFT JOIN public.roles r ON r.id = ur.role_id
ORDER BY u.created_at DESC;
