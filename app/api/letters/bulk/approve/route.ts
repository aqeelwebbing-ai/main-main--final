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
    const { letterIds, notes } = body

    // Validate inputs
    if (!Array.isArray(letterIds) || letterIds.length === 0) {
      return NextResponse.json(
        { error: 'letterIds must be a non-empty array' },
        { status: 400 }
      )
    }

    if (letterIds.length > 100) {
      return NextResponse.json(
        { error: 'Maximum 100 letters can be approved at once' },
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

    // Update all letters to approved status
    const { error: updateError, data: updatedLetters } = await supabase
      .from('letters')
      .update({
        status: 'approved',
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_notes: notes || 'Approved via bulk operation',
      })
      .in('id', letterIds)
      .select()

    if (updateError) {
      console.error('[BulkApprove] Error updating letters:', updateError)
      return NextResponse.json(
        { error: 'Failed to approve letters' },
        { status: 500 }
      )
    }

    // Log bulk action in audit
    const auditLogsPromises = letterIds.map((letterId: string) =>
      supabase.rpc('log_letter_audit', {
        p_letter_id: letterId,
        p_user_id: user.id,
        p_action: 'bulk_approved',
        p_old_status: 'under_review',
        p_new_status: 'approved',
        p_notes: `Bulk approved: ${notes || 'No notes'}`,
      }).catch((err) => {
        console.error(`[BulkApprove] Audit log failed for ${letterId}:`, err)
        // Continue on audit log failure
      })
    )

    await Promise.all(auditLogsPromises)

    // Queue approval emails
    const emailQueuePromises = (updatedLetters || []).map((letter: any) =>
      supabase
        .from('email_queue')
        .insert({
          to: letter.subscriber_email || '',
          template: 'letter-approved',
          data: {
            letterTitle: letter.title,
            letterLink: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/letters/${letter.id}`,
          },
          status: 'pending',
        })
        .catch((err) => {
          console.error(`[BulkApprove] Email queue failed for ${letter.id}:`, err)
        })
    )

    await Promise.allSettled(emailQueuePromises)

    console.log('[BulkApprove] Successfully approved letters:', {
      count: letterIds.length,
      admin: user.id,
      timestamp: new Date().toISOString(),
    })

    return NextResponse.json({
      success: true,
      approved_count: letterIds.length,
      message: `Successfully approved ${letterIds.length} letter(s)`,
    })
  } catch (error) {
    console.error('[BulkApprove] Unexpected error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
