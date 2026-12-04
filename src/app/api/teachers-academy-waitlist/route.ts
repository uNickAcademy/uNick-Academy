import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export async function POST(req: NextRequest) {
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

  const { email, locale } = (body ?? {}) as { email?: unknown; locale?: unknown }
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const cleanLocale = locale === 'en' ? 'en' : 'pl'

  if (!EMAIL_RE.test(cleanEmail)) {
    return NextResponse.json({ error: 'Podaj prawidłowy adres e-mail.' }, { status: 400 })
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('teachers_academy_waitlist')
    .insert({ email: cleanEmail, locale: cleanLocale })

  // Unique violation (already on the list) still reads as success to the visitor.
  if (error && error.code !== '23505') {
    console.error('[TeachersAcademyWaitlist] insert error:', error.message)
    return NextResponse.json({ error: 'Nie udało się zapisać adresu e-mail.' }, { status: 500 })
  }

  await admin.from('admin_notifications').insert({
    kind: 'teachers_academy_waitlist',
    title: 'Nowe zgłoszenie — lista oczekujących Teachers Academy',
    body: cleanEmail,
  }).then(undefined, (e: unknown) => console.error('[TeachersAcademyWaitlist] notify error:', e))

  return NextResponse.json({ success: true })
}
