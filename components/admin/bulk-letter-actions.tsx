'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { CheckCircle2, XCircle, Loader2, AlertTriangle } from 'lucide-react'

interface BulkLetterActionsProps {
  selectedLetterIds: string[]
  onClearSelection: () => void
  onRefresh: () => Promise<void>
}

export function BulkLetterActions({
  selectedLetterIds,
  onClearSelection,
  onRefresh,
}: BulkLetterActionsProps) {
  const [approveDialogOpen, setApproveDialogOpen] = useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')
  const [loading, setLoading] = useState(false)

  if (selectedLetterIds.length === 0) {
    return null
  }

  const handleBulkApprove = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/letters/bulk/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          letterIds: selectedLetterIds,
          notes: 'Bulk approved by admin',
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to approve letters')
      }

      toast.success(`✓ ${data.approved_count} letters approved`, {
        icon: <CheckCircle2 className="w-4 h-4" />,
      })

      onClearSelection()
      await onRefresh()
      setApproveDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to approve letters'
      toast.error(errorMessage, {
        icon: <AlertTriangle className="w-4 h-4" />,
      })
    } finally {
      setLoading(false)
    }
  }

  const handleBulkReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason', {
        icon: <AlertTriangle className="w-4 h-4" />,
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/letters/bulk/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          letterIds: selectedLetterIds,
          rejectionReason: rejectionReason.trim(),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to reject letters')
      }

      toast.success(`✓ ${data.rejected_count} letters rejected`, {
        icon: <XCircle className="w-4 h-4" />,
      })

      onClearSelection()
      setRejectionReason('')
      await onRefresh()
      setRejectDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to reject letters'
      toast.error(errorMessage, {
        icon: <AlertTriangle className="w-4 h-4" />,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Floating action bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-4 z-40">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Checkbox checked={true} disabled />
            <span className="font-medium text-sm">
              {selectedLetterIds.length} letter{selectedLetterIds.length !== 1 ? 's' : ''} selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onClearSelection}
              disabled={loading}
            >
              Clear Selection
            </Button>

            <Button
              size="sm"
              variant="default"
              onClick={() => setApproveDialogOpen(true)}
              disabled={loading}
              className="gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <CheckCircle2 className="w-4 h-4" />
              Approve All
            </Button>

            <Button
              size="sm"
              variant="destructive"
              onClick={() => setRejectDialogOpen(true)}
              disabled={loading}
              className="gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <XCircle className="w-4 h-4" />
              Reject All
            </Button>
          </div>
        </div>
      </div>

      {/* Spacer for floating bar */}
      <div className="h-20" />

      {/* Approve Confirmation Dialog */}
      <AlertDialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve {selectedLetterIds.length} Letters?</AlertDialogTitle>
            <AlertDialogDescription>
              All selected letters will be marked as approved. Subscribers will receive approval
              notifications via email. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleBulkApprove}
            disabled={loading}
            className="bg-green-600 hover:bg-green-700"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Approve All
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Confirmation Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Reject {selectedLetterIds.length} Letters?</AlertDialogTitle>
            <AlertDialogDescription>
              All selected letters will be marked as rejected. Subscribers will receive rejection
              notifications with the reason provided.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 py-4">
            <label className="text-sm font-medium">Rejection Reason</label>
            <Textarea
              placeholder="Explain why these letters are being rejected..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="min-h-24"
              disabled={loading}
            />
          </div>

          <div className="flex justify-end gap-2">
            <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkReject}
              disabled={loading || !rejectionReason.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Reject All
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
