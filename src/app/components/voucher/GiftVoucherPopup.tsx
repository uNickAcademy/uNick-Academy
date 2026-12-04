'use client'

import { useCallback, useEffect, useRef } from 'react'
import styles from './GiftVoucherPopup.module.css'
import { VOUCHER_CAMPAIGN } from '@/lib/vouchers/campaign'

const PROMOTION_START = Date.parse(VOUCHER_CAMPAIGN.startsAt)
const PROMOTION_END = Date.parse(VOUCHER_CAMPAIGN.endsAt)

export default function GiftVoucherPopup({ locale }: { locale: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useCallback(() => {
    dialog.current?.close()
  }, [])

  useEffect(() => {
    if (locale !== 'pl' || Date.now() < PROMOTION_START || Date.now() >= PROMOTION_END) return
    const currentDialog = dialog.current
    // Open on each home-page visit, including after a previous dismissal.
    if (currentDialog && !currentDialog.open) currentDialog.showModal()
    return () => currentDialog?.close()
  }, [locale])

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="gift-voucher-title" aria-describedby="gift-voucher-note"
      onCancel={event => { event.preventDefault(); close() }}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close()
      }}>
      <button className={styles.close} type="button" onClick={close} aria-label="Zamknij ofertę świątecznych voucherów">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
          <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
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
        <a className={styles.button} href="/voucher#zakup">Wybierz voucher na prezent</a>
        <button className={styles.later} type="button" onClick={close}>Teraz zostaję na stronie</button>
        <p className={styles.details}>Cztery wartości do wyboru · 12 miesięcy ważności</p>
      </div>
    </dialog>
  )
}
