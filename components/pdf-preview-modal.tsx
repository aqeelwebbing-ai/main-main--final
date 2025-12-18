'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Download, Eye, Loader2, AlertCircle } from 'lucide-react'

interface PdfPreviewModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  letterId: string
  letterTitle?: string
  onDownload?: () => void
}

export function PdfPreviewModal({
  open,
  onOpenChange,
  letterId,
  letterTitle = 'Letter',
  onDownload,
}: PdfPreviewModalProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setPdfUrl(null)
      setError(null)
      return
    }

    const fetchPdf = async () => {
      setLoading(true)
      setError(null)

      try {
        const response = await fetch(`/api/letters/${letterId}/pdf`)
        
        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || 'Failed to load PDF')
        }

        const data = await response.json()
        
        if (data.pdf_url) {
          setPdfUrl(data.pdf_url)
        } else if (data.success) {
          // PDF is being returned as blob
          const blob = await response.blob()
          const url = URL.createObjectURL(blob)
          setPdfUrl(url)
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load PDF'
        setError(errorMessage)
        console.error('[PdfPreview] Error loading PDF:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchPdf()
  }, [open, letterId])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5" />
            {letterTitle} - PDF Preview
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex flex-col gap-4">
          {loading && (
            <div className="flex items-center justify-center h-96 bg-muted rounded-lg">
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading PDF preview...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-sm text-destructive">Failed to load preview</p>
                <p className="text-xs text-destructive/80 mt-1">{error}</p>
              </div>
            </div>
          )}

          {pdfUrl && !loading && !error && (
            <>
              <div className="flex-1 bg-muted rounded-lg overflow-hidden border">
                <iframe
                  src={`${pdfUrl}#toolbar=0`}
                  className="w-full h-full border-0"
                  title={`${letterTitle} PDF Preview`}
                />
              </div>

              <div className="flex items-center justify-between">
                <Badge variant="outline" className="flex items-center gap-2">
                  <Eye className="w-3 h-3" />
                  Preview Mode
                </Badge>

                <Button
                  onClick={() => {
                    // Download the PDF
                    if (pdfUrl) {
                      const link = document.createElement('a')
                      link.href = pdfUrl
                      link.download = `${letterTitle.replace(/\s+/g, '_')}.pdf`
                      document.body.appendChild(link)
                      link.click()
                      document.body.removeChild(link)

                      onDownload?.()
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
