import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { notifySchoolEmail } from '@/lib/email/send'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export async function POST(req: NextRequest) {
  if (Number(req.headers.get('content-length') || 0) > 50000) {
    return NextResponse.json({ error: 'Formularz jest zbyt duży.' }, { status: 413 })
  }
  const origin = req.headers.get('origin')
  if (req.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== req.nextUrl.origin)) {
    return NextResponse.json({ error: 'Nie można wysłać formularza z tej strony.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Nieprawidłowe dane.' }, { status: 400 })
  }

  const { fullName, email, phone, city, experience, motivation, videoUrl, locale } = (body ?? {}) as Record<string, unknown>

  const cleanFullName = typeof fullName === 'string' ? fullName.trim() : ''
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const cleanMotivation = typeof motivation === 'string' ? motivation.trim() : ''
  const cleanLocale = locale === 'en' ? 'en' : 'pl'

  if (!cleanFullName || !EMAIL_RE.test(cleanEmail) || !cleanMotivation) {
    return NextResponse.json({ error: 'Imię i nazwisko, e-mail oraz uzasadnienie są wymagane.' }, { status: 400 })
  }

  const cleanPhone = typeof phone === 'string' ? phone.trim() || null : null
  const cleanCity = typeof city === 'string' ? city.trim() || null : null
  const cleanExperience = typeof experience === 'string' ? experience.trim() || null : null
  const cleanVideoUrl = typeof videoUrl === 'string' ? videoUrl.trim() || null : null

  const admin = createAdminClient()
  const { data: application, error } = await admin
    .from('teacher_applications')
    .insert({
      full_name: cleanFullName,
      email: cleanEmail,
      phone: cleanPhone,
      city: cleanCity,
      experience: cleanExperience,
      motivation: cleanMotivation,
      video_url: cleanVideoUrl,
      locale: cleanLocale,
    })
    .select('id')
    .single()

  if (error || !application) {
    console.error('[TeacherApplication] insert error:', error?.message)
    return NextResponse.json({ error: 'Nie udało się zapisać zgłoszenia.' }, { status: 500 })
  }

  await admin.from('admin_notifications').insert({
    kind: 'teacher_application',
    title: `Nowe zgłoszenie nauczyciela: ${cleanFullName}`,
    body: `${cleanEmail}${cleanPhone ? ` · tel. ${cleanPhone}` : ''}${cleanCity ? ` · ${cleanCity}` : ''}`,
  }).then(undefined, (e: unknown) => console.error('[TeacherApplication] notify error:', e))

  await notifySchoolEmail({
    title: `Nowe zgłoszenie nauczyciela: ${cleanFullName}`,
    lines: [
      `Imię i nazwisko: ${cleanFullName}`,
      `E-mail: ${cleanEmail}`,
      cleanPhone ? `Telefon: ${cleanPhone}` : '',
      cleanCity ? `Miasto: ${cleanCity}` : '',
      cleanExperience ? `Doświadczenie: ${cleanExperience}` : '',
      `Dlaczego chce dołączyć: ${cleanMotivation}`,
      cleanVideoUrl ? `Wideo: ${cleanVideoUrl}` : '',
    ],
    actionLabel: 'Otwórz panel administratora →',
    actionPath: '/admin',
  })

  return NextResponse.json({ success: true, id: application.id }, { status: 201 })
}
