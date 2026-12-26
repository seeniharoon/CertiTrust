-- SQL Schema Setup for CertiTrust Academic Verification System
-- Run this in the SQL Editor of your Supabase project dashboard: https://supabase.com

-- Create universities table
CREATE TABLE IF NOT EXISTS public.universities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    address TEXT,
    email TEXT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    status TEXT DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;

-- Create policies for universities (For public readout and full access for verification/admin clients)
CREATE POLICY "Public read access to universities" ON public.universities FOR SELECT USING (true);
CREATE POLICY "Allow all management for admin clients" ON public.universities FOR ALL USING (true);

-- Insert starting seed institutions to replicate original layout
INSERT INTO public.universities (name, address, email, username, password, status) VALUES
('Kalasalingam Academy of Research and Education', 'Anand Nagar, Krishnankoil, Tamil Nadu 626126', 'registrar@klu.ac.in', 'mit_registries', 'mit_root_pass##', 'Active'),
('Stanford University', '450 Serra Mall, Stanford, CA', 'records@stanford.edu', 'stan_reg_ops', 'stan***vault99', 'Active'),
('Harvard University', 'Massachusetts Hall, Cambridge, MA', 'registrar@harvard.edu', 'harvard_node', 'harv_secure_sys5x', 'Active'),
('University of Oxford', 'Wellington Square, Oxford, UK', 'degrees@ox.ac.uk', 'oxford_registry', 'oxford_sys_sec!!', 'Pending')
ON CONFLICT (username) DO NOTHING;

-- Create certificates table
CREATE TABLE IF NOT EXISTS public.certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_name TEXT NOT NULL,
    register_id TEXT NOT NULL,
    department TEXT NOT NULL,
    degree TEXT NOT NULL,
    graduation_year INT NOT NULL,
    issue_date DATE NOT NULL,
    file_hash TEXT UNIQUE NOT NULL,
    file_name TEXT,
    file_url TEXT,
    certificate_image TEXT,
    university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- Create policies for certificates
CREATE POLICY "Public read access to certificates" ON public.certificates FOR SELECT USING (true);
CREATE POLICY "Allow university to insert certificates" ON public.certificates FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all modifications on certificates" ON public.certificates FOR ALL USING (true);

-- Migration query helper for existing tables
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS certificate_image TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS university_name TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS university TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS transaction_id TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS block_number BIGINT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS issuer_wallet TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS ipfs_cid TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS contract_address TEXT;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS network TEXT;
ALTER TABLE public.certificates ALTER COLUMN transaction_id DROP NOT NULL;
ALTER TABLE public.certificates ALTER COLUMN block_number DROP NOT NULL;

-- Migration update to rename institution if already inserted in Supabase
UPDATE public.universities 
SET name = 'Kalasalingam Academy of Research and Education',
    address = 'Anand Nagar, Krishnankoil, Tamil Nadu 626126',
    email = 'registrar@klu.ac.in'
WHERE name = 'Massachusetts Inst of Tech' OR username = 'mit_registries';

