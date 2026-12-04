'use client'

import {FormEvent, useEffect, useRef, useState} from 'react'
import Button from '../../../components/Button'
import styles from '../../../components/foundation/FoundationInterestForm.module.css'
import {
  CONTACT_CONSENT_TEXT,
  HEARD_FROM,
  MARKETING_CONSENT_TEXT,
  PRACTICUM_TERMS_TEXT,
  TIERS,
  validatePracticumApplication,
} from '@/lib/teacher-academy/application'

const TIER_LABELS: Record<string, string> = {
  basic: 'Basic, €297: the method, the practicum and everything you need to learn to teach',
  full: 'Full, €497: everything in Basic plus the complete lesson library',
  mentored: 'Mentored, €897: everything in Full plus one-to-one support',
}

type Errors = Record<string, string>

const Err = ({name, errors}: {name: string; errors: Errors}) =>
  errors[name] ? <p id={`${name}-error`} className={styles.error}>{errors[name]}</p> : null

export default function ApplyForm({initialTier}: {initialTier?: string}) {
  const startedAt = useRef(0)
  const summary = useRef<HTMLDivElement>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [reference, setReference] = useState<string | null>(null)

  useEffect(() => { startedAt.current = Date.now() }, [])

  const showErrors = (e: Errors) => {
    setErrors(e)
    requestAnimationFrame(() => summary.current?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload = {
      fullName: form.get('fullName'),
      email: form.get('email'),
      phone: form.get('phone'),
      tier: form.get('tier'),
      heardFrom: form.get('heardFrom'),
      motivation: form.get('motivation'),
      practicumTerms: form.get('practicumTerms') === 'on',
      contactConsent: form.get('contactConsent') === 'on',
      marketingConsent: form.get('marketingConsent') === 'on',
      startedAt: startedAt.current,
    }
    const check = validatePracticumApplication(payload)
    if (!check.ok) return showErrors(check.errors)

    setSending(true)
    setErrors({})
    try {
      const res = await fetch('/api/teacher-academy/apply', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      })
      const result = await res.json().catch(() => ({}))
      if (!res.ok) showErrors(result.errors ?? {form: result.error ?? 'Something went wrong. Please try again.'})
      else setReference(result.reference ?? '')
    } catch {
      showErrors({form: 'Something went wrong. Please try again.'})
    } finally {
      setSending(false)
    }
  }

  if (reference !== null) {
    return (
      <div className={`${styles.shell} ${styles.success}`} role="status" aria-live="polite">
        <span className={styles.successMark} aria-hidden="true">✓</span>
        <h3>You&apos;re on the list</h3>
        <p>
          Your reference is <strong>{reference}</strong>. We&apos;ll email you when places for the next intake open,
          before anyone else hears about it.
        </p>
      </div>
    )
  }

  const tierDefault = TIERS.includes(initialTier as never) ? initialTier : 'full'

  return (
    <form className={styles.shell} onSubmit={submit} noValidate aria-busy={sending}>
      <p className={styles.requiredHint}>Fields marked * are required.</p>
      {Object.keys(errors).length > 0 && (
        <div ref={summary} tabIndex={-1} role="alert" className={styles.summary}>
          <h3>Please check the form</h3>
          <ul>{Object.values(errors).map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <fieldset disabled={sending}>
        <legend>1. About you</legend>
        <label>First and last name *
          <input name="fullName" autoComplete="name" maxLength={120} aria-invalid={Boolean(errors.fullName)} aria-describedby="fullName-error" />
          <Err name="fullName" errors={errors} />
        </label>
        <div className={styles.cols}>
          <label>Email *
            <input name="email" type="email" autoComplete="email" maxLength={254} aria-invalid={Boolean(errors.email)} aria-describedby="email-error" />
            <Err name="email" errors={errors} />
          </label>
          <label>Phone <span className={styles.optional}>(optional)</span>
            <input name="phone" type="tel" autoComplete="tel" maxLength={30} aria-invalid={Boolean(errors.phone)} aria-describedby="phone-error" />
            <Err name="phone" errors={errors} />
          </label>
        </div>
      </fieldset>

      <fieldset disabled={sending}>
        <legend>2. Your package</legend>
        <div role="radiogroup" aria-describedby="tier-error" className={styles.choices} style={{flexDirection: 'column', alignItems: 'flex-start'}}>
          {TIERS.map((tier) => (
            <label key={tier}>
              <input type="radio" name="tier" value={tier} defaultChecked={tier === tierDefault} /> {TIER_LABELS[tier]}
            </label>
          ))}
        </div>
        <p className={styles.fieldHint}>You can change your mind before paying. Nothing is charged now.</p>
        <Err name="tier" errors={errors} />
        <label>Where did you hear about us? <span className={styles.optional}>(optional)</span>
          <select name="heardFrom" defaultValue="">
            <option value="">Choose one</option>
            {HEARD_FROM.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
          </select>
        </label>
        <label>What makes you want to teach? <span className={styles.optional}>(optional)</span>
          <textarea name="motivation" rows={4} maxLength={2000} />
        </label>
      </fieldset>

      <fieldset disabled={sending}>
        <legend>3. The practicum and consents</legend>
        <label className={styles.consent}>
          <input type="checkbox" name="practicumTerms" aria-describedby="practicumTerms-error" />
          <span>{PRACTICUM_TERMS_TEXT} *</span>
        </label>
        <Err name="practicumTerms" errors={errors} />
        <label className={styles.consent}>
          <input type="checkbox" name="contactConsent" aria-describedby="contactConsent-error" />
          <span>{CONTACT_CONSENT_TEXT} *</span>
        </label>
        <Err name="contactConsent" errors={errors} />
        <label className={styles.consent}>
          <input type="checkbox" name="marketingConsent" />
          <span>{MARKETING_CONSENT_TEXT}</span>
        </label>
      </fieldset>

      <Button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Join the waitlist'}</Button>
    </form>
  )
}
