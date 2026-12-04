'use client'

import { useCallback, useEffect, useRef } from 'react'
import styles from './GiftVoucherPopup.module.css'
import { VOUCHER_CAMPAIGN } from '@/lib/vouchers/campaign'

const DISMISSED_KEY = 'unick-christmas-2026-dismissed'
const PROMOTION_START = Date.parse(VOUCHER_CAMPAIGN.startsAt)
const PROMOTION_END = Date.parse(VOUCHER_CAMPAIGN.endsAt)

export default function GiftVoucherPopup({ locale }: { locale: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const rememberDismissal = useCallback(() => {
    try { sessionStorage.setItem(DISMISSED_KEY, '1') } catch { /* Optional preference. */ }
  }, [])
  const close = useCallback(() => {
    dialog.current?.close()
    rememberDismissal()
  }, [rememberDismissal])

  useEffect(() => {
    if (locale !== 'pl' || Date.now() < PROMOTION_START || Date.now() >= PROMOTION_END) return
    let dismissed = false
    try { dismissed = sessionStorage.getItem(DISMISSED_KEY) === '1' } catch { /* Storage may be unavailable. */ }
    const forcePreview = new URLSearchParams(window.location.search).get('voucher-preview') === '1'
    if (!dismissed || forcePreview) dialog.current?.showModal()
    return () => dialog.current?.close()
  }, [locale])

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="gift-voucher-title" aria-describedby="gift-voucher-note"
      onCancel={event => { event.preventDefault(); close() }} onClose={rememberDismissal}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close()
      }}>
      <button className={styles.close} type="button" onClick={close} aria-label="Zamknij ofertę świątecznych voucherów">×</button>
      <div className={styles.artwork}>
        {/* Supplied artwork preserves uNickorn's official shield. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/voucher-preview/assets/christmas-voucher-art.webp" width="1080" height="1350" alt="uNickorn w szaliczku ze świątecznym voucherem na prezent." />
      </div>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>ŚWIĄTECZNE PREZENTY · DO 24 GRUDNIA</p>
        <h2 id="gift-voucher-title">Podaruj komuś<br /><em>więcej niż słowa.</em></h2>
        <p>Pod choinką może czekać coś więcej niż rzecz. Podaruj bliskiej osobie rozmowy, nowe możliwości i odwagę do poznawania świata.</p>
        <p id="gift-voucher-note" className={styles.note}>Voucher na zajęcia z native speakerami — z kodem i miejscem na imię. Do wydrukowania lub przekazania online.</p>
        <a className={styles.button} href="/voucher#zakup" onClick={rememberDismissal}>Wybierz voucher na prezent</a>
        <button className={styles.later} type="button" onClick={close}>Teraz zostaję na stronie</button>
        <p className={styles.details}>Cztery wartości do wyboru · 12 miesięcy ważności</p>
      </div>
    </dialog>
  )
}
