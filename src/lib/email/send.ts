import { Resend } from 'resend'
import {
  welcomeEmail,
  lessonConfirmationEmail,
  lessonReminderEmail,
  overdueEmail,
  referralEmail,
  bulkMessageEmail,
  progressDigestEmail,
  paymentReceiptEmail,
  bookingReceivedEmail,
  bookingApprovedEmail,
  monthlyPaymentEmail,
  internalNotificationEmail,
  comebackEmail,
  availabilityThankYouEmail,
  agentLowcaEmail,
  groupReservationEmail,
  adviceReceivedEmail,
  groupPrepEmail,
  groupStartReminderEmail,
} from './templates'
import type { AuthEmailMessage } from './auth-email'

const FROM = 'uNick Academy <hello@unick-academy.pl>'
const FOUNDATION_FROM = 'uNick Academy Foundation <hello@unick-academy.pl>'
const AUTH_FROM = 'uNick Academy <hello@unick-academy.pl>'

// Leniwa inicjalizacja — klient powstaje dopiero przy wysyłce, gdy jest klucz.
// Dzięki temu build nie wywala się, gdy RESEND_API_KEY nie jest ustawiony.
function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY
  return key ? new Resend(key) : null
}

// ──────────────────────────────────────────
// Pomocnik wysyłki
// ──────────────────────────────────────────
async function send(to: string, subject: string, html: string, from = FROM) {
  const resend = getResend()
  if (!resend) {
    console.warn('[Email] Brak RESEND_API_KEY — pomijam wysyłkę e-maila.')
    return
  }
  try {
    await resend.emails.send({ from, to, subject, html })
  } catch (err) {
    console.error(`[Email] Błąd wysyłki do ${to}:`, err)
    // Nie rzucamy błędu – email to nie blokujący krok
  }
}

// Wiadomości uwierzytelniające są krytyczne: błąd musi wrócić do hooka,
// aby Supabase mógł ponowić próbę zamiast potwierdzić cichy sukces.
export async function sendAuthActionEmail(
  message: AuthEmailMessage,
  idempotencyKey: string,
): Promise<void> {
  const resend = getResend()
  if (!resend) throw new Error('Brak RESEND_API_KEY.')

  const { error } = await resend.emails.send(
    {
      from: AUTH_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: 'hello@unick-academy.pl',
    },
    { idempotencyKey },
  )
  if (error) throw new Error(`Resend: ${error.message}`)
}

// Czy Resend jest skonfigurowany (klucz API)
export function isEmailConfigured() {
  return !!process.env.RESEND_API_KEY
}

// Adres szkoły do powiadomień wewnętrznych. Nadpisywalny przez env (można
// podać kilka adresów po przecinku), żeby zmiana nie wymagała deploya.
const SCHOOL_NOTIFY_EMAIL = process.env.SCHOOL_NOTIFY_EMAIL || 'hello@unick-academy.pl'
const FOUNDATION_NOTIFY_EMAIL = process.env.FOUNDATION_NOTIFY_EMAIL || SCHOOL_NOTIFY_EMAIL

const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const foundationWrap=(body:string,en=false)=>`<!doctype html><html lang="${en?'en':'pl'}"><body style="font-family:Arial;background:#f7f3e9;padding:20px"><div style="max-width:560px;margin:auto;background:white"><header style="background:#1e3449;color:white;padding:28px;text-align:center"><b>uNick Academy Foundation</b></header><main style="padding:32px">${body}</main><footer style="padding:20px;text-align:center;color:#64748b;background:#f8fafc;font-size:12px">UNICK ACADEMY FOUNDATION · KRS 0001212961<br>${en?'This message concerns only the Creators of the Future project.':'Wiadomość dotyczy wyłącznie projektu „Kreatorzy Przyszłości”.'}</footer></div></body></html>`
export async function sendFoundationInterestConfirmation(to:string,p:{contactName:string;participantFirstName:string;locale?:string}){if(p.locale==='en'){await send(to,'We have received your submission: Creators of the Future',foundationWrap(`<h2>Thank you for your submission</h2><p>${esc(p.contactName.split(' ')[0])}, we have saved your expression of interest for ${esc(p.participantFirstName)}.</p><div style="background:#edf7f5;padding:18px;border-left:4px solid #247e85"><b>Your submission is saved.</b><p>To take part, the participant must live in the municipality of Tarnowo Podgórne, Rokietnica, Kaźmierz or Szamotuły. Submitting the form does not guarantee a place.</p></div><p>We will contact you about available places, the schedule and next steps. We will use your data only for this project. It will not be added to a newsletter or used for paid course offers.</p>`,true),FOUNDATION_FROM);return}await send(to,'Otrzymaliśmy zgłoszenie — Kreatorzy Przyszłości',foundationWrap(`<h2>Dziękujemy za zgłoszenie</h2><p>${esc(p.contactName.split(' ')[0])}, zapisaliśmy zgłoszenie chęci udziału dla ${esc(p.participantFirstName)}.</p><div style="background:#edf7f5;padding:18px;border-left:4px solid #247e85"><b>Zgłoszenie jest zapisane.</b><p>Warunkiem udziału jest zamieszkanie w gminie Tarnowo Podgórne, Rokietnica, Kaźmierz lub Szamotuły. Wysłanie formularza nie gwarantuje miejsca.</p></div><p>Skontaktujemy się w sprawie dostępnych miejsc, harmonogramu i kolejnych kroków. Dane wykorzystamy wyłącznie w sprawie projektu — nie trafią do newslettera ani oferty płatnych kursów.</p>`),FOUNDATION_FROM)}
export async function sendWinterWeekConfirmation(to:string,p:{contactName:string;participantName:string;reference:string;dateLabel:string;hours:string;priority:boolean;locale?:string}){if(p.locale==='en'){await send(to,'We have received your submission: Winter Project Week',foundationWrap(`<h2>Thank you for your submission</h2><p>${esc(p.contactName.split(' ')[0])}, we have saved your Winter Project Week submission for ${esc(p.participantName)}.</p><div style="background:#edf7f5;padding:18px;border-left:4px solid #247e85"><b>Submission ${esc(p.reference)} is saved.</b><p>Winter Project Week takes place on 22–26 February 2027, daily from ${esc(p.hours)}. Participation is free and there are 20 places. Submitting the form does not guarantee a place${p.priority?'':', and priority goes to participants of the regular Creators of the Future classes'}.</p></div><p>We will contact you to confirm participation and next steps. We will use your data only for this project. It will not be added to a newsletter or used for paid course offers.</p>`,true),FOUNDATION_FROM);return}await send(to,'Otrzymaliśmy zgłoszenie — Winter Project Week',foundationWrap(`<h2>Dziękujemy za zgłoszenie</h2><p>${esc(p.contactName.split(' ')[0])}, zapisaliśmy zgłoszenie na Winter Project Week dla ${esc(p.participantName)}.</p><div style="background:#edf7f5;padding:18px;border-left:4px solid #247e85"><b>Zgłoszenie ${esc(p.reference)} jest zapisane.</b><p>Winter Project Week odbędzie się ${esc(p.dateLabel)}, codziennie w godzinach ${esc(p.hours)}. Udział jest bezpłatny, a miejsc jest 20. Wysłanie formularza nie gwarantuje miejsca${p.priority?'':', a pierwszeństwo mają osoby biorące udział w regularnych zajęciach „Kreatorów Przyszłości”'}.</p></div><p>Skontaktujemy się w sprawie potwierdzenia udziału i kolejnych kroków. Dane wykorzystamy wyłącznie w sprawie projektu, nie trafią do newslettera ani oferty płatnych kursów.</p>`),FOUNDATION_FROM)}
export async function notifyFoundationEmail(p:{title:string;lines:string[];adminPath?:string;linkLabel?:string}){const url=`${process.env.NEXT_PUBLIC_APP_URL||'https://unick-academy.pl'}${p.adminPath||'/admin/fundacja'}`,html=foundationWrap(`<h2>${esc(p.title)}</h2>${p.lines.map(x=>`<p>${esc(x)}</p>`).join('')}<a href="${url}">${esc(p.linkLabel||'Otwórz deklaracje')}</a>`);for(const to of FOUNDATION_NOTIFY_EMAIL.split(',').map(x=>x.trim()).filter(Boolean))await send(to,p.title,html,FOUNDATION_FROM)}

// ──────────────────────────────────────────
// The uNickorn Ball
// ──────────────────────────────────────────

// Osobna oprawa, bo stopka `foundationWrap` mówi wprost, że wiadomość dotyczy
// projektu „Kreatorzy Przyszłości". Bal to inne wydarzenie tej samej Fundacji.
const ballWrap = (body: string) => `<!doctype html><html lang="pl"><body style="margin:0;font-family:Georgia,'Times New Roman',serif;background:#0d1526;padding:24px 12px"><div style="max-width:560px;margin:auto;background:#fffdf9"><header style="background:#0d1526;color:#e8d9b0;padding:32px 24px;text-align:center;border-bottom:1px solid #b8975a"><div style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#b8975a">uNick Academy Foundation</div><div style="font-size:26px;margin-top:10px;letter-spacing:.02em">The uNickorn Ball</div><div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#9fb0c9;margin-top:8px">27 listopada 2026</div></header><main style="padding:32px 28px;color:#25303f;font-size:15px;line-height:1.7">${body}</main><footer style="padding:20px;text-align:center;color:#64748b;background:#f4f0e8;font-size:12px;font-family:Arial,sans-serif">UNICK ACADEMY FOUNDATION · KRS 0001212961<br>Nowa 23, Rumianek, 62-080 Tarnowo Podgórne</footer></div></body></html>`

/**
 * Mail z danymi do wpłaty, wysyłany po zapisaniu zgłoszenia na bal.
 *
 * Inaczej niż reszta wysyłek w tym pliku ZWRACA wynik zamiast połykać błąd:
 * bez tego strona pokazywałaby „wysłaliśmy e-mail" także wtedy, gdy nic nie
 * wyszło, a gość zostałby bez numeru rachunku i bez wiedzy, że coś poszło źle.
 */
/**
 * Powiadomienie dla Fundacji o osiągnięciu progu frekwencji.
 *
 * Adres jest wpisany na sztywno, a nie brany z FOUNDATION_NOTIFY_EMAIL: to
 * wiadomość zamówiona wprost na hello@unick-academy.pl i ma tam trafić
 * niezależnie od tego, jak ustawione są zmienne powiadomień.
 */
export async function sendBallMilestone(to: string, p: {
  threshold: number
  seats: number
  registrations: number
  paidSeats: number
}): Promise<boolean> {
  const resend = getResend()
  if (!resend) {
    console.error('[Bal] Brak RESEND_API_KEY — powiadomienie o progu NIE zostało wysłane.')
    return false
  }
  const url = `${process.env.NEXT_PUBLIC_APP_URL || 'https://unick-academy.pl'}/admin/bal`
  const html = ballWrap(
    `<h2 style="margin-top:0">Mamy ${p.seats} zgłoszonych miejsc</h2>`
    + `<p>Liczba zgłoszonych uczestników The uNickorn Ball przekroczyła ${p.threshold}.</p>`
    + `<table style="width:100%;border-collapse:collapse;margin:22px 0;border-top:1px solid #e3dccd;border-bottom:1px solid #e3dccd">`
    + `<tr><td style="padding:9px 0;color:#5b6675;font-size:13px">Zgłoszone miejsca</td><td style="padding:9px 0;font-weight:bold">${p.seats}</td></tr>`
    + `<tr><td style="padding:9px 0;color:#5b6675;font-size:13px">W tym opłacone</td><td style="padding:9px 0;font-weight:bold">${p.paidSeats}</td></tr>`
    + `<tr><td style="padding:9px 0;color:#5b6675;font-size:13px">Liczba zgłoszeń</td><td style="padding:9px 0;font-weight:bold">${p.registrations}</td></tr>`
    + `</table>`
    + `<p>To powiadomienie wychodzi tylko raz. Pełna lista jest w panelu: `
    + `<a href="${url}" style="color:#8A6A28">${url}</a>.</p>`
  )
  try {
    await resend.emails.send({
      from: FOUNDATION_FROM, to,
      subject: `The uNickorn Ball: ${p.seats} zgłoszonych miejsc`,
      html,
    })
    return true
  } catch (err) {
    console.error('[Bal] Nie udało się wysłać powiadomienia o progu:', err)
    return false
  }
}

export async function sendBallRegistration(to: string, p: {
  reference: string
  contactName: string
  ticketSummary: string
  seats: number
  amount: number
  recipient: string
  iban: string
  transferTitle: string
  hasTableRequest: boolean
}): Promise<boolean> {
  const resend = getResend()
  if (!resend) {
    console.error('[Bal] Brak RESEND_API_KEY — mail z danymi do wpłaty NIE został wysłany.')
    return false
  }

  const row = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:9px 0;color:#5b6675;font-size:13px;width:44%;vertical-align:top">${esc(label)}</td>`
    + `<td style="padding:9px 0;${strong ? 'font-weight:bold;font-size:17px;' : ''}color:#25303f">${esc(value)}</td></tr>`

  const html = ballWrap(
    `<p>Dziękujemy za zgłoszenie na The uNickorn Ball, który odbędzie się 27 listopada 2026 roku w Hotelu 500 w Tarnowie Podgórnym.</p>`
    + `<table style="width:100%;border-collapse:collapse;margin:22px 0;border-top:1px solid #e3dccd;border-bottom:1px solid #e3dccd">`
    + row('Numer zgłoszenia', p.reference)
    + row('Zgłoszone miejsca', `${p.ticketSummary} (${p.seats} ${p.seats === 1 ? 'miejsce' : 'miejsca'})`)
    + row('Kwota do wpłaty', `${p.amount} zł`, true)
    + `</table>`
    + `<div style="background:#f4f0e8;border-left:3px solid #b8975a;padding:18px 20px;margin:22px 0">`
    + `<table style="width:100%;border-collapse:collapse">`
    + row('Odbiorca', p.recipient)
    + row('Numer rachunku', p.iban)
    + row('Tytuł przelewu', p.transferTitle)
    + `</table></div>`
    + `<p>Prosimy o wpłatę w ciągu 48 godzin. Po jej zaksięgowaniu wyślemy potwierdzenie miejsc.`
    + (p.hasTableRequest ? ` Prośbę dotyczącą stolika zapiszemy i postaramy się ją uwzględnić.` : '')
    + `</p><p style="margin-top:24px">Do zobaczenia na balu!<br><strong>UNICK ACADEMY FOUNDATION</strong></p>`
  )

  try {
    await resend.emails.send({
      from: FOUNDATION_FROM,
      to,
      subject: 'Twoje zgłoszenie na The uNickorn Ball i dane do wpłaty',
      html,
    })
    return true
  } catch (err) {
    console.error(`[Bal] Nie udało się wysłać maila do ${to}:`, err)
    return false
  }
}

// Powiadomienie e-mail do szkoły o nowym zapisie/zapytaniu — fire-and-forget,
// nigdy nie blokuje odpowiedzi dla klienta (błąd wysyłki tylko logujemy).
// Odpowiednik notifySchoolSms, ale mailem — SMS wymaga osobnego tokenu.
export async function notifySchoolEmail(params: {
  title: string
  lines: string[]
  actionLabel?: string
  actionPath?: string
}): Promise<void> {
  try {
    const { subject, html } = internalNotificationEmail(params)
    const recipients = SCHOOL_NOTIFY_EMAIL.split(',').map((e) => e.trim()).filter(Boolean)
    for (const to of recipients) await send(to, subject, html)
  } catch (err) {
    console.error('[Email] Powiadomienie szkoły nie wyszło:', err)
  }
}

// Wysyłka masowa do listy odbiorców {email, name}. Zwraca liczbę wysłanych.
export async function sendBulkMessage(
  recipients: { email: string; name: string }[],
  subject: string,
  body: string,
): Promise<number> {
  let sent = 0
  for (const r of recipients) {
    if (!r.email) continue
    const { subject: subj, html } = bulkMessageEmail(r.name || 'Cześć', subject, body)
    await send(r.email, subj, html)
    sent++
  }
  return sent
}

// Teacher Academy: gotowy HTML z src/lib/teacher-academy/emails.ts.
export async function sendTeacherAcademyEmail(to: string, subject: string, html: string) {
  await send(to, subject, html, 'Milly & Nick, uNick Academy <hello@unick-academy.pl>')
}

// ──────────────────────────────────────────
// Publiczne funkcje
// ──────────────────────────────────────────
export async function sendWelcomeEmail(to: string, name: string, referralCode: string) {
  const { subject, html } = welcomeEmail(name, referralCode)
  await send(to, subject, html)
}

export async function sendLessonConfirmation(to: string, params: {
  studentName: string
  teacherName: string
  date: string
  time: string
  topic: string
  type: 'online' | 'offline'
  meetLink?: string
}) {
  const { subject, html } = lessonConfirmationEmail(params)
  await send(to, subject, html)
}

// Zapis online przyjęty — czeka na potwierdzenie terminu przez szkołę.
export async function sendBookingReceived(to: string, params: {
  studentName: string
  teacherName: string
  date: string
  time: string
}) {
  const { subject, html } = bookingReceivedEmail(params)
  await send(to, subject, html)
}

// Admin zatwierdził termin — potwierdzenie + link do płatności za 1. lekcję.
export async function sendBookingApproved(to: string, params: {
  studentName: string
  teacherName: string
  date: string
  time: string
  meetLink?: string
  amount?: number | null
  paymentUrl?: string | null
  recurring?: boolean
}) {
  const { subject, html } = bookingApprovedEmail(params)
  await send(to, subject, html)
}

// Miesięczna opłata z góry — wysyłana 1. dnia miesiąca.
export async function sendMonthlyPayment(to: string, params: {
  studentName: string
  monthLabel: string
  amount: number
  paymentUrl?: string | null
  items?: { name: string; amount: number }[]
}) {
  const { subject, html } = monthlyPaymentEmail(params)
  await send(to, subject, html)
}

export async function sendLessonReminder(to: string, params: {
  studentName: string
  teacherName: string
  date: string
  time: string
  type: 'online' | 'offline'
  meetLink?: string
}) {
  const { subject, html } = lessonReminderEmail(params)
  await send(to, subject, html)
}

export async function sendOverdueNotification(to: string, params: {
  studentName: string
  amount: number
  dueDate: string
}) {
  const { subject, html } = overdueEmail(params)
  await send(to, subject, html)
}

export async function sendReferralNotification(to: string, params: {
  referrerName: string
  referredName: string
  creditAmount: number
}) {
  const { subject, html } = referralEmail(params)
  await send(to, subject, html)
}

export async function sendPaymentReceipt(to: string, params: {
  studentName: string
  amount: number
  method: string
  balanceAfter?: number
}) {
  const { subject, html } = paymentReceiptEmail(params)
  await send(to, subject, html)
}

export async function sendProgressDigest(to: string, params: {
  studentName: string
  weekLabel: string
  lessonsCount: number
  hours: number
  topics: string[]
  homework: string[]
  nextLesson?: { date: string; time: string } | null
}) {
  const { subject, html } = progressDigestEmail(params)
  await send(to, subject, html)
}

// Zwraca wprost, czy wiadomość poszła. Zwykłe send() połyka błędy, bo przy
// pojedynczym mailu lepiej nie wywracać całej operacji — ale przy wysyłce do
// setek osób cichy błąd oznacza raport „wysłano 260, nieudanych 0", mimo że
// nic nie doszło. Kampania musi znać prawdę, żeby zapisać ją w logu.
export async function sendComeback(to: string, params: {
  firstName: string
  referralCode: string
  trackToken?: string
  przypomnienie?: boolean
}): Promise<{ ok: true } | { ok: false; blad: string }> {
  const resend = getResend()
  if (!resend) return { ok: false, blad: 'Brak RESEND_API_KEY' }

  const { subject, html } = comebackEmail({
    ...params,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || 'https://unick-academy.pl',
  })
  try {
    const { error } = await resend.emails.send({ from: FROM, to, subject, html })
    if (error) return { ok: false, blad: `${error.name}: ${error.message}` }
    return { ok: true }
  } catch (err) {
    return { ok: false, blad: err instanceof Error ? err.message : String(err) }
  }
}

export async function sendAvailabilityThankYou(to: string, params: {
  parentFirstName: string
  childName: string
  assignedReferralCode: string
  passwordLink?: string | null
}) {
  const { subject, html } = availabilityThankYouEmail({
    ...params,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || 'https://unick-academy.pl',
  })
  return send(to, subject, html)
}

// Pierwsza odpowiedź Agenta Łowcy na nowe zapytanie. W przeciwieństwie do
// send() zwraca sukces/błąd wprost — wołający zapisuje w agent_usage, czy
// wiadomość faktycznie poszła, więc cichy fallback tutaj zafałszowałby telemetrię.
export async function sendAgentLowcaEmail(to: string, params: {
  subject: string
  body: string
}): Promise<boolean> {
  const resend = getResend()
  if (!resend) return false
  const { subject, html } = agentLowcaEmail({
    ...params,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || 'https://unick-academy.pl',
  })
  try {
    const { error } = await resend.emails.send({ from: FROM, to, subject, html })
    return !error
  } catch (err) {
    console.error('[AgentLowca] Błąd wysyłki:', err)
    return false
  }
}

// ──────────────────────────────────────────
// Zapisy przez kreator /zapisy
// ──────────────────────────────────────────

// Natychmiast po rezerwacji miejsca w grupie.
export async function sendGroupReservation(to: string, params: {
  studentName: string
  groupName: string
  schedule: string
  firstLessonDate: string | null
  format: 'online' | 'offline' | null
  pricePerMonth: number | null
  passwordLink?: string | null
}) {
  const { subject, html } = groupReservationEmail(params)
  await send(to, subject, html)
}

// Zgłoszenie bez konkretnego terminu — „jeszcze nie wiem" i zajęcia indywidualne.
export async function sendAdviceReceived(to: string, params: {
  name: string
  individual?: boolean
  passwordLink?: string | null
}) {
  const { subject, html } = adviceReceivedEmail(params)
  await send(to, subject, html)
}

// Dobę po rezerwacji: co zabrać / jak dojechać albo link i test połączenia.
export async function sendGroupPrep(to: string, params: {
  studentName: string
  groupName: string
  schedule: string
  format: 'online' | 'offline' | null
}) {
  const { subject, html } = groupPrepEmail(params)
  await send(to, subject, html)
}

// Trzy dni przed pierwszymi zajęciami grupy.
export async function sendGroupStartReminder(to: string, params: {
  studentName: string
  groupName: string
  schedule: string
  firstLessonDate: string
  format: 'online' | 'offline' | null
}) {
  const { subject, html } = groupStartReminderEmail(params)
  await send(to, subject, html)
}
