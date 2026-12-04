// uNick Teacher Academy emails: the application confirmation and the January
// launch sequence. Brand colours (red #B4321E, navy #1E3282), English copy,
// no em dashes.

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://unick-academy.pl'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function taWrap(content: string, unsubscribeToken?: string): string {
  const footer = unsubscribeToken
    ? `<a href="${APP_URL}/wypisz-sie?t=${unsubscribeToken}" style="color:#6B7280;text-decoration:underline;">Unsubscribe from these emails</a>`
    : 'You are getting this because you joined the uNick Teacher Academy waitlist.'
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:20px;background:#FAF4EC;">
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;color:#25303F;border-radius:16px;overflow:hidden;">
<div style="background:#1E3282;padding:24px 36px;"><p style="margin:0;color:#ffffff;font-size:13px;letter-spacing:1px;text-transform:uppercase;">uNick Teacher Academy</p>
<h1 style="margin:6px 0 0;color:#ffffff;font-size:22px;">The Shameless English Teacher</h1></div>
<div style="padding:32px 36px;font-size:16px;line-height:1.7;">${content}</div>
<div style="padding:20px 36px;border-top:1px solid #E7DFD2;font-size:12px;color:#767F8C;">uNick Academy · hello@unick-academy.pl<br>${footer}</div>
</div></body></html>`
}

export function taButton(label: string, url: string) {
  return `<p style="margin:24px 0;"><a href="${url}" style="display:inline-block;padding:14px 28px;background:#B4321E;color:#ffffff;font-weight:700;text-decoration:none;border-radius:999px;">${esc(label)}</a></p>`
}

export function applicationReceivedEmail(p: { fullName: string; reference: string }) {
  const first = esc(p.fullName.split(' ')[0])
  return {
    subject: "You're on the list: The Shameless English Teacher",
    html: taWrap(`
<p>Hi ${first},</p>
<p>Thanks for joining the waitlist. Your reference is <strong>${esc(p.reference)}</strong>.</p>
<p>Here's what happens next. Places for the January intake are limited, because we mentor new teachers in small groups of up to six. You'll hear from us before anyone else when they open.</p>
<p>Until then, nothing to do. If you have a question, just reply to this email, a real person reads it.</p>
${taButton('Read about the programme again', `${APP_URL}/en/teacher-academy`)}
<p>Milly and Nick<br>uNick Academy</p>`),
  }
}

// ── Launch sequence ─────────────────────────────────────────────────────────
// Day 1 is the day the cart opens (TEACHER_ACADEMY_LAUNCH_START).
// "waitlist" emails go to everyone on the waitlist (they asked to hear when
// places open). "marketing" emails go only to people who ticked the
// marketing box. A step with no body is skipped, so the sequence can go
// live with only the finished emails.
export type LaunchStep = {
  key: string
  day: number
  audience: 'waitlist' | 'marketing'
  slot?: 'pm' // default is the morning run; 'pm' goes in the evening run
  angle: string
  subject: string
  body: string | null // HTML paragraphs; {{first_name}} and {{apply_url}} are filled in
}

export const LAUNCH_SEQUENCE: LaunchStep[] = [
  { key: 'open-1', day: 1, audience: 'waitlist', angle: 'Open: the full offer and the practicum', subject: 'Places are open', body: null },
  { key: 'open-2', day: 2, audience: 'marketing', angle: 'Open: the value stack, obstacle by obstacle', subject: "Everything between you and your first student", body: null },
  { key: 'open-3', day: 3, audience: 'marketing', angle: 'Open: the Real Students Guarantee explained', subject: 'Real students in your first month', body: null },
  { key: 'proof-1', day: 4, audience: 'marketing', angle: 'Proof: beta case study, the person who got three students', subject: 'From terrified to three students', body: null },
  { key: 'proof-2', day: 5, audience: 'marketing', angle: 'Proof: the one who was terrified in lesson one', subject: 'Lesson one nerves', body: null },
  { key: 'proof-3', day: 6, audience: 'marketing', angle: 'Proof: a practicum student testimonial', subject: 'What a practice student said', body: null },
  { key: 'proof-4', day: 8, audience: 'marketing', angle: 'Proof: the price ladder in action', subject: 'How she set her first price', body: null },
  { key: 'obj-qualified', day: 9, audience: 'marketing', angle: 'Objection: "I\'m not qualified"', subject: "\"I'm not qualified\"", body: null },
  { key: 'obj-native', day: 10, audience: 'marketing', angle: 'Objection: "I\'m not a native speaker"', subject: "\"I'm not a native speaker\"", body: null },
  { key: 'obj-time', day: 11, audience: 'marketing', angle: 'Objection: "I don\'t have time"', subject: "\"I don't have time\"", body: null },
  { key: 'obj-free', day: 12, audience: 'marketing', angle: 'Objection: "I don\'t want to work for free" (handle with care)', subject: "\"I don't want to work for free\"", body: null },
  { key: 'close-1', day: 13, audience: 'waitlist', angle: 'Close: places remaining, honestly counted', subject: 'Places left for January', body: null },
  { key: 'close-2', day: 14, audience: 'waitlist', angle: 'Close: final day, morning', subject: 'Last day to join this intake', body: null },
  { key: 'close-3', day: 14, slot: 'pm', audience: 'waitlist', angle: 'Close: final day, evening', subject: 'Closing tonight', body: null },
]

export function launchEmail(step: LaunchStep, p: { fullName: string; trackToken: string }) {
  const body = (step.body ?? '')
    .replaceAll('{{first_name}}', esc(p.fullName.split(' ')[0]))
    .replaceAll('{{apply_url}}', `${APP_URL}/en/teacher-academy`)
  return { subject: step.subject, html: taWrap(body, p.trackToken) }
}

// Which day of the launch it is (1-based) in Warsaw time, or null outside it.
export function launchDay(startIso: string | undefined, now = new Date()): number | null {
  if (!startIso || !/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return null
  const today = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Warsaw' }))
  const start = new Date(`${startIso}T00:00:00`)
  const day = Math.floor((today.getTime() - start.getTime()) / 86_400_000) + 1
  return day >= 1 && day <= 14 ? day : null
}
