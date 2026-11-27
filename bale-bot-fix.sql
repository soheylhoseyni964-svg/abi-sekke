-- این کد را یک‌بار در Supabase > SQL Editor اجرا کنید.
-- تنظیمات ربات بله را جداگانه ذخیره می‌کند تا با ذخیره سایر تنظیمات سایت پاک نشود.

CREATE OR REPLACE FUNCTION public.save_bale_config(p_config JSONB)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_version BIGINT;
BEGIN
  UPDATE public.app_state
  SET data = jsonb_set(
        COALESCE(data, '{}'::jsonb),
        '{settings,baleBot}',
        COALESCE(p_config, '{}'::jsonb),
        true
      ),
      version = version + 1,
      updated_at = NOW()
  WHERE id = 'main'
  RETURNING version INTO new_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'State not found';
  END IF;

  RETURN new_version;
END;
$$;

REVOKE ALL ON FUNCTION public.save_bale_config(JSONB)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_bale_config(JSONB)
TO service_role;
