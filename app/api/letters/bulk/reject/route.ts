import { createClient } from '@/lib/supabase/server'
import { isAdminAuthenticated } from '@/lib/auth/admin-session'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    // Verify admin authentication
    const adminAuth = await isAdminAuthenticated()
    if (!adminAuth.authenticated) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { letterIds, rejectionReason } = body

    // Validate inputs
    if (!Array.isArray(letterIds) || letterIds.length === 0) {
      return NextResponse.json(
        { error: 'letterIds must be a non-empty array' },
        { status: 400 }
      )
    }

    if (letterIds.length > 100) {
      return NextResponse.json(
        { error: 'Maximum 100 letters can be rejected at once' },
        { status: 400 }
      )
    }

    if (!rejectionReason || typeof rejectionReason !== 'string' || rejectionReason.trim().length === 0) {
      return NextResponse.json(
        { error: 'Rejection reason is required' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Admin user not found' },
        { status: 401 }
      )
    }

    // Update all letters to rejected status
    const { error: updateError, data: updatedLetters } = await supabase
      .from('letters')
      .update({
        status: 'rejected',
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: rejectionReason,
        review_notes: `Bulk rejected: ${rejectionReason}`,
      })
      .in('id', letterIds)
      .select()

    if (updateError) {
      console.error('[BulkReject] Error updating letters:', updateError)
      return NextResponse.json(
        { error: 'Failed to reject letters' },
        { status: 500 }
      )
    }

    // Log bulk action in audit
    const auditLogsPromises = letterIds.map((letterId: string) =>
      supabase.rpc('log_letter_audit', {
        p_letter_id: letterId,
        p_user_id: user.id,
        p_action: 'bulk_rejected',
        p_old_status: 'under_review',
        p_new_status: 'rejected',
        p_notes: `Bulk rejected: ${rejectionReason}`,
      }).catch((err) => {
        console.error(`[BulkReject] Audit log failed for ${letterId}:`, err)
        // Continue on audit log failure
      })
    )

    await Promise.all(auditLogsPromises)

    // Queue rejection emails
    const emailQueuePromises = (updatedLetters || []).map((letter: any) =>
      supabase
        .from('email_queue')
        .insert({
          to: letter.subscriber_email || '',
          template: 'letter-rejected',
          data: {
            letterTitle: letter.title,
            rejectionReason: rejectionReason,
            letterLink: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/letters/${letter.id}`,
          },
          status: 'pending',
        })
        .catch((err) => {
          console.error(`[BulkReject] Email queue failed for ${letter.id}:`, err)
        })
    )

    await Promise.allSettled(emailQueuePromises)

    console.log('[BulkReject] Successfully rejected letters:', {
      count: letterIds.length,
      admin: user.id,
      timestamp: new Date().toISOString(),
    })

    return NextResponse.json({
      success: true,
      rejected_count: letterIds.length,
      message: `Successfully rejected ${letterIds.length} letter(s)`,
    })
  } catch (error) {
    console.error('[BulkReject] Unexpected error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
