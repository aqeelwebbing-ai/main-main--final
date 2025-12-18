import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const BUCKET_NAME = 'letter-pdfs'
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

export interface StorePdfOptions {
  userId: string
  letterId: string
  fileName: string
  pdfBuffer: Buffer
  contentType?: string
}

export interface PdfStorageResult {
  success: boolean
  pdf_url?: string
  error?: string
  signedUrl?: string
}

/**
 * Initialize and ensure PDF storage bucket exists
 */
export async function initializePdfBucket(supabase: SupabaseClient): Promise<boolean> {
  try {
    // List buckets to check if our bucket exists
    const { data: buckets } = await supabase.storage.listBuckets()
    
    const bucketExists = buckets?.some(b => b.name === BUCKET_NAME)
    
    if (!bucketExists) {
      // Create the bucket if it doesn't exist
      await supabase.storage.createBucket(BUCKET_NAME, {
        public: false,
        fileSizeLimit: MAX_FILE_SIZE,
      })
      console.log(`[PDFStorage] Created bucket: ${BUCKET_NAME}`)
    }
    
    return true
  } catch (error) {
    console.error('[PDFStorage] Failed to initialize bucket:', error)
    return false
  }
}

/**
 * Store a PDF in Supabase Storage and return the file path
 */
export async function storePdfInStorage(
  supabase: SupabaseClient,
  options: StorePdfOptions
): Promise<PdfStorageResult> {
  try {
    // Validate inputs
    if (!options.userId || !options.letterId || !options.fileName || !options.pdfBuffer) {
      return {
        success: false,
        error: 'Missing required parameters for PDF storage',
      }
    }

    // Validate file size
    if (options.pdfBuffer.length > MAX_FILE_SIZE) {
      return {
        success: false,
        error: `PDF exceeds maximum file size of ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      }
    }

    // Create a unique file path: user_id/letter_id/filename_timestamp.pdf
    const timestamp = Date.now()
    const sanitizedFileName = options.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filePath = `${options.userId}/${options.letterId}/${sanitizedFileName}_${timestamp}.pdf`

    // Upload to storage
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, options.pdfBuffer, {
        contentType: options.contentType || 'application/pdf',
        upsert: false,
      })

    if (error) {
      console.error('[PDFStorage] Upload error:', error)
      return {
        success: false,
        error: `Failed to upload PDF: ${error.message}`,
      }
    }

    // Generate signed URL valid for 7 days
    const { data: signedUrlData, error: signError } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(filePath, 7 * 24 * 60 * 60) // 7 days

    if (signError) {
      console.error('[PDFStorage] Signed URL error:', signError)
      return {
        success: false,
        error: `Failed to generate signed URL: ${signError.message}`,
      }
    }

    // Return the file path and signed URL
    const fileUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${filePath}`

    return {
      success: true,
      pdf_url: fileUrl,
      signedUrl: signedUrlData?.signedUrl,
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('[PDFStorage] Storage error:', errorMessage)
    return {
      success: false,
      error: `PDF storage error: ${errorMessage}`,
    }
  }
}

/**
 * Get a signed URL for an existing PDF in storage
 */
export async function getPdfSignedUrl(
  supabase: SupabaseClient,
  filePath: string,
  expirySeconds: number = 3600 // 1 hour default
): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(filePath, expirySeconds)

    if (error) {
      console.error('[PDFStorage] Failed to generate signed URL:', error)
      return null
    }

    return data?.signedUrl || null
  } catch (error) {
    console.error('[PDFStorage] Signed URL error:', error)
    return null
  }
}

/**
 * Delete a PDF from storage (for cleanup/archival)
 */
export async function deletePdfFromStorage(
  supabase: SupabaseClient,
  filePath: string
): Promise<boolean> {
  try {
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath])

    if (error) {
      console.error('[PDFStorage] Delete error:', error)
      return false
    }

    console.log(`[PDFStorage] Deleted: ${filePath}`)
    return true
  } catch (error) {
    console.error('[PDFStorage] Delete error:', error)
    return false
  }
}
