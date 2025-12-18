-- Migration: Add PDF storage support to letters table
-- Description: Adds pdf_url column to store references to PDFs in Supabase Storage
-- Date: 2024

BEGIN;

-- Add pdf_url column if it doesn't exist
ALTER TABLE public.letters
ADD COLUMN IF NOT EXISTS pdf_url text;

-- Add index for pdf_url queries
CREATE INDEX IF NOT EXISTS idx_letters_pdf_url ON public.letters(pdf_url);

-- Add pdf_generated_at column to track when PDF was generated
ALTER TABLE public.letters
ADD COLUMN IF NOT EXISTS pdf_generated_at timestamp with time zone;

-- Add index for tracking PDF generation times
CREATE INDEX IF NOT EXISTS idx_letters_pdf_generated_at ON public.letters(pdf_generated_at);

-- Add comment to pdf_url column
COMMENT ON COLUMN public.letters.pdf_url IS 'URL to the generated PDF stored in Supabase Storage';
COMMENT ON COLUMN public.letters.pdf_generated_at IS 'Timestamp when PDF was generated and stored';

COMMIT;
