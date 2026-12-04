import {NextRequest, NextResponse} from 'next/server'
import {createAdminClient} from '@/lib/supabase/server'
import {notifySchoolEmail, sendTeacherAcademyEmail} from '@/lib/email/send'
import {applicationReceivedEmail} from '@/lib/teacher-academy/emails'
import {
  CONTACT_CONSENT_TEXT,
  CURRENT_INTAKE,
  MARKETING_CONSENT_TEXT,
  PRACTICUM_TERMS_TEXT,
  PRACTICUM_TERMS_VERSION,
  validatePracticumApplication,
} from '@/lib/teacher-academy/application'

export const runtime = 'nodejs'

// Practicum application / waitlist for uNick Teacher Academy.
// Order: consent record, then application, then the admin bell.
// The bell must never undo a saved application.
export async function POST(request: NextRequest) {
  if (Number(request.headers.get('content-length') || 0) > 20000) {
    return NextResponse.json({error: 'The form is too large.'}, {status: 413})
  }
  const origin = request.headers.get('origin')
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== request.nextUrl.origin)) {
    return NextResponse.json({error: 'This form cannot be sent from another site.'}, {status: 403})
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({error: 'Invalid data.'}, {status: 400})
  }

  const validation = validatePracticumApplication(body)
  if (!validation.ok) return NextResponse.json({errors: validation.errors}, {status: 400})
  const data = validation.data
  const db = createAdminClient()

  // Existing account with this email, if any, so the guide unlocks on sign in.
  const {data: profile} = await db.from('profiles').select('id').eq('email', data.email).maybeSingle()

  // The marketing opt-in reuses the school's existing "marketing" consent type,
  // so the existing campaign tools respect it.
  const consents: Record<string, unknown> = {
    teacher_academy_practicum_terms: {accepted: true, version: PRACTICUM_TERMS_VERSION, text: PRACTICUM_TERMS_TEXT},
    teacher_academy_contact: {accepted: true, text: CONTACT_CONSENT_TEXT},
  }
  if (data.marketingConsent) {
    const {data: marketingType} = await db.from('consent_types').select('id').eq('code', 'marketing').maybeSingle()
    if (marketingType) consents[marketingType.id] = true
    consents.teacher_academy_marketing = {accepted: true, text: MARKETING_CONSENT_TEXT}
  }

  const {data: consent, error: consentError} = await db
    .from('consent_acceptances')
    .insert({email: data.email, full_name: data.fullName, consents})
    .select('id')
    .single()
  if (consentError || !consent) {
    console.error('[TeacherAcademy] consent insert failed', consentError?.code)
    return NextResponse.json({error: 'We could not save your application. Please try again.'}, {status: 500})
  }

  const {data: row, error} = await db
    .from('practicum_applications')
    .insert({
      profile_id: profile?.id ?? null,
      full_name: data.fullName,
      email: data.email,
      phone: data.phone,
      tier: data.tier,
      intake: CURRENT_INTAKE,
      heard_from: data.heardFrom,
      notes: data.motivation,
      consent_acceptance_id: consent.id,
    })
    .select('id, reference')
    .single()

  if (error?.code === '23505') {
    return NextResponse.json(
      {error: "You're already on the list for this intake. We'll be in touch, no need to apply again."},
      {status: 409},
    )
  }
  if (error || !row) {
    console.error('[TeacherAcademy] application insert failed', error?.code)
    return NextResponse.json({error: 'We could not save your application. Please try again.'}, {status: 500})
  }

  await db
    .from('admin_notifications')
    .insert({
      kind: 'teacher_academy_application',
      title: `Teacher Academy: nowe zgłoszenie ${row.reference}, ${data.fullName}`,
      body: [data.tier, data.email, data.phone, data.heardFrom ? `źródło: ${data.heardFrom}` : null].filter(Boolean).join(' · '),
    })
    .then(undefined, (e: unknown) => console.error('[TeacherAcademy] notify failed', e))

  const confirmation = applicationReceivedEmail({fullName: data.fullName, reference: row.reference})
  await Promise.all([
    sendTeacherAcademyEmail(data.email, confirmation.subject, confirmation.html),
    notifySchoolEmail({
      title: `Teacher Academy: nowe zgłoszenie ${row.reference}, ${data.fullName}`,
      lines: [`Pakiet: ${data.tier}`, `E-mail: ${data.email}`, data.phone ? `Telefon: ${data.phone}` : '', data.motivation ? `Dlaczego: ${data.motivation}` : ''].filter(Boolean),
      actionLabel: 'Otwórz zgłoszenia',
      actionPath: '/admin/akademia',
    }),
  ]).catch((e) => console.error('[TeacherAcademy] emails failed', e))

  return NextResponse.json({success: true, reference: row.reference}, {status: 201})
}
