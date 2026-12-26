-- Migration: Independent Per-University Blockchain & Pinata Configuration
-- Safe, non-destructive migration. Preserves all existing universities and certificates.

-- 1. Create university_configs table
CREATE TABLE IF NOT EXISTS public.university_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    university_id UUID NOT NULL UNIQUE REFERENCES public.universities(id) ON DELETE CASCADE,
    contract_address TEXT DEFAULT '',
    pinata_api_key TEXT DEFAULT '',
    pinata_api_secret TEXT DEFAULT '',
    pinata_jwt TEXT DEFAULT '',
    pinata_gateway TEXT DEFAULT 'https://azure-giant-rodent-714.mypinata.cloud',
    status TEXT NOT NULL DEFAULT 'Not Configured' CHECK (status IN ('Not Configured', 'Configured', 'Configuration Error')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.university_configs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if re-running
DROP POLICY IF EXISTS "Deny public read of university_configs" ON public.university_configs;
DROP POLICY IF EXISTS "Allow university_configs management" ON public.university_configs;

-- Block all direct anon/authenticated access via Supabase REST API.
-- Only the Node.js backend using SUPABASE_SERVICE_ROLE_KEY can access university_configs.
CREATE POLICY "Deny direct access to university_configs"
    ON public.university_configs
    FOR ALL
    USING (false)
    WITH CHECK (false);

-- 3. Auto-initialize configuration row for every newly created university
CREATE OR REPLACE FUNCTION public.init_university_config()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.university_configs (university_id, status)
    VALUES (NEW.id, 'Not Configured')
    ON CONFLICT (university_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_init_university_config ON public.universities;
CREATE TRIGGER trg_init_university_config
    AFTER INSERT ON public.universities
    FOR EACH ROW
    EXECUTE FUNCTION public.init_university_config();

-- 4. Initialize rows for all existing universities as 'Not Configured'
INSERT INTO public.university_configs (university_id, status)
SELECT id, 'Not Configured'
FROM public.universities
ON CONFLICT (university_id) DO NOTHING;

-- 5. Preserve Kalasalingam Academy of Research and Education's Contract Address (idempotent: never overwrite existing)
UPDATE public.university_configs
SET contract_address = '0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462',
    status = 'Configured',
    updated_at = timezone('utc'::text, now())
WHERE university_id = 'aca56cf9-dde2-4a4f-b62f-0af2401c478f'
  AND (contract_address IS NULL OR contract_address = '');
