// Shared validation for the uNick Teacher Academy practicum application.
// Used by the form (instant feedback) and the API route (the real check).

export const CURRENT_INTAKE = '2027-01'
export const PRACTICUM_TERMS_VERSION = '2026-12'
export const TIERS = ['basic', 'full', 'mentored'] as const
export type Tier = (typeof TIERS)[number]

export const HEARD_FROM = [
  {value: 'instagram', label: 'Instagram'},
  {value: 'youtube', label: 'YouTube'},
  {value: 'linkedin', label: 'LinkedIn'},
  {value: 'newsletter', label: 'uNick newsletter'},
  {value: 'friend', label: 'A friend or colleague'},
  {value: 'unick', label: 'I teach or have taught with uNick'},
  {value: 'other', label: 'Somewhere else'},
] as const

export const PRACTICUM_TERMS_TEXT =
  'I understand that practicum lessons are unpaid, supervised practice with real students. ' +
  'I agree to receive mentor feedback, and to ask each practice student for written and video feedback at the end.'
export const CONTACT_CONSENT_TEXT =
  'uNick Academy may contact me by email or phone about my application and the practicum.'
export const MARKETING_CONSENT_TEXT =
  'Send me occasional teaching tips and news from uNick Teacher Academy. I can unsubscribe any time.'

export type PracticumApplication = {
  fullName: string
  email: string
  phone: string | null
  tier: Tier
  heardFrom: string | null
  motivation: string | null
  practicumTerms: true
  contactConsent: true
  marketingConsent: boolean
}

type Result = {ok: true; data: PracticumApplication} | {ok: false; errors: Record<string, string>}

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function validatePracticumApplication(input: unknown): Result {
  const v = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const errors: Record<string, string> = {}

  // Too fast or very old submissions are usually bots (same rule as other forms).
  const startedAt = Number(v.startedAt)
  if (!startedAt || Date.now() - startedAt < 2500 || Date.now() - startedAt > 86_400_000) {
    errors.form = 'Please refresh the page and try again.'
  }

  const fullName = text(v.fullName, 120)
  const email = text(v.email, 254).toLowerCase()
  const phone = text(v.phone, 30)
  const tier = text(v.tier, 20) as Tier
  const heardFrom = text(v.heardFrom, 30)
  const motivation = text(v.motivation, 2000)

  if (fullName.split(/\s+/).filter(Boolean).length < 2) errors.fullName = 'Please give your first and last name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Please check your email address.'
  if (phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone)) errors.phone = 'Please check your phone number, or leave it empty.'
  if (!TIERS.includes(tier)) errors.tier = 'Please choose a package.'
  if (heardFrom && !HEARD_FROM.some((h) => h.value === heardFrom)) errors.heardFrom = 'Please choose an option.'
  if (v.practicumTerms !== true) errors.practicumTerms = 'Please confirm the practicum terms.'
  if (v.contactConsent !== true) errors.contactConsent = 'We need this to be able to reply to you.'

  if (Object.keys(errors).length) return {ok: false, errors}
  return {
    ok: true,
    data: {
      fullName,
      email,
      phone: phone || null,
      tier,
      heardFrom: heardFrom || null,
      motivation: motivation || null,
      practicumTerms: true,
      contactConsent: true,
      marketingConsent: v.marketingConsent === true,
    },
  }
}
