import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { sendTeacherAcademyEmail } from '@/lib/email/send'
import { CURRENT_INTAKE } from '@/lib/teacher-academy/application'
import { LAUNCH_SEQUENCE, launchDay, launchEmail } from '@/lib/teacher-academy/emails'

export const runtime = 'nodejs'

// uNick Teacher Academy launch sequence. Runs twice a day from Vercel Cron.
//
// Off by default. It only sends when TEACHER_ACADEMY_LAUNCH_START is set to the
// cart-open date (YYYY-MM-DD) and the teacher_academy_email_log table exists.
// Each person gets each email at most once (unique application_id + step),
// people on email_optouts are skipped, and "marketing" emails only go to
// people who ticked the marketing box on the form.
export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const day = launchDay(process.env.TEACHER_ACADEMY_LAUNCH_START)
  if (day == null) return NextResponse.json({ skipped: 'outside launch window or not configured' })

  const hourWarsaw = Number(new Date().toLocaleString('en-US', { timeZone: 'Europe/Warsaw', hour: 'numeric', hour12: false }))
  const slot = hourWarsaw >= 14 ? 'pm' : 'am'
  const steps = LAUNCH_SEQUENCE.filter((s) => s.day === day && (s.slot ?? 'am') === slot && s.body)
  if (steps.length === 0) return NextResponse.json({ day, slot, skipped: 'no finished email for this slot' })

  const db = createAdminClient()

  // Without the log we can't guarantee "once per person", so we send nothing.
  const { error: logError } = await db.from('teacher_academy_email_log').select('id').limit(1)
  if (logError) {
    console.error('[TeacherAcademy] email log missing, not sending', logError.code)
    return NextResponse.json({ error: 'teacher_academy_email_log is not available' }, { status: 500 })
  }

  const { data: apps, error } = await db
    .from('practicum_applications')
    .select('id, full_name, email, consent_acceptances(consents)')
    .eq('intake', CURRENT_INTAKE)
    .not('status', 'in', '(withdrawn,rejected)')
  if (error) return NextResponse.json({ error: error.code }, { status: 500 })

  const { data: optRows } = await db.from('email_optouts').select('email_norm')
  const optedOut = new Set((optRows ?? []).map((r) => r.email_norm as string))

  const result: Record<string, number> = {}
  for (const step of steps) {
    let sent = 0
    for (const app of apps ?? []) {
      const email = (app.email as string).trim().toLowerCase()
      if (optedOut.has(email)) continue
      const consents = (app.consent_acceptances as { consents?: Record<string, unknown> } | null)?.consents ?? {}
      if (step.audience === 'marketing' && !consents.teacher_academy_marketing) continue

      // Claim the send first; a duplicate key means it already went out.
      const { data: claim, error: claimError } = await db
        .from('teacher_academy_email_log')
        .insert({ application_id: app.id, email, step: step.key })
        .select('track_token')
        .single()
      if (claimError || !claim) continue

      const { subject, html } = launchEmail(step, { fullName: app.full_name as string, trackToken: claim.track_token as string })
      await sendTeacherAcademyEmail(email, subject, html)
      sent++
    }
    result[step.key] = sent
  }

  return NextResponse.json({ day, slot, sent: result })
}
