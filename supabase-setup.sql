-- اجرای یک‌باره در Supabase SQL Editor
CREATE TABLE IF NOT EXISTS public.app_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

INSERT INTO public.app_state (id, data)
VALUES ('main', '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.save_app_state(
  p_id TEXT,
  p_data JSONB,
  p_expected_version BIGINT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_version BIGINT;
  new_version BIGINT;
BEGIN
  SELECT version INTO current_version
  FROM public.app_state
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'State not found';
  END IF;

  IF current_version <> p_expected_version THEN
    RAISE EXCEPTION 'Version conflict';
  END IF;

  UPDATE public.app_state
  SET data = p_data,
      version = version + 1,
      updated_at = NOW()
  WHERE id = p_id
  RETURNING version INTO new_version;

  RETURN new_version;
END;
$$;

REVOKE ALL ON FUNCTION public.save_app_state(TEXT, JSONB, BIGINT)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_app_state(TEXT, JSONB, BIGINT)
TO service_role;

-- ذخیره مستقل تنظیمات ربات بله؛ مانع بازنویسی توکن در اثر ذخیره هم‌زمان سایر تنظیمات می‌شود.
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

