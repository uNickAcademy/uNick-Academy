"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import Button from "./Button";
import { getPrimaryNav, platformLinks, siteConfig } from "../lib/site-config";
import { isFormOpen } from "@/lib/availability/window";

import styles from "./Navbar.module.css";

function switchLocalePath(pathname, targetLocale) {
  const segments = pathname.split("/");
  segments[1] = targetLocale;
  return segments.join("/") || `/${targetLocale}`;
}

function DropdownItem({ item, pathname, onNavigate }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isChildActive = item.children.some((child) => pathname === child.href);

  return (
    <div className={styles.dropdown} ref={dropdownRef}>
      <button
        className={`${styles.navLink} ${isChildActive ? styles.active : ""}`}
        onClick={() => setDropdownOpen((v) => !v)}
        aria-expanded={dropdownOpen}
        aria-haspopup="true"
        type="button"
      >
        {item.label}
        <svg className={styles.chevron} width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
          <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {dropdownOpen && (
        <div className={styles.dropdownMenu}>
          {item.children.map((child) => {
            const isActive = pathname === child.href;
            return (
              <Link
                key={child.href}
                href={child.href}
                className={`${styles.dropdownLink} ${isActive ? styles.active : ""}`}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  setDropdownOpen(false);
                  onNavigate?.();
                }}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Navbar({ locale, dict, hideLanguageSwitcher = false }) {
  const [open, setOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(null);
  const pathname = usePathname();
  const primaryNav = getPrimaryNav(locale, dict);
  const homeHref = `/${locale}`;
  // TYMCZASOWE (nabór wrzesień 2026) — formularz jest tylko po polsku, więc
  // przycisk pokazuje się wyłącznie na /pl. Usuń razem z resztą naboru,
  // patrz docs/FORMULARZ-DOSTEPNOSCI.md.
  const showAvailabilityCta = locale === "pl" && isFormOpen();

  return (
    <header className={styles.header}>
      <div className={`container ${styles.bar}`}>
        <Link href={homeHref} className={styles.logo} onClick={() => setOpen(false)}>
          <span className={styles.logoMark}>
            <Image src="/brand/shield.png" alt="" width={26} height={33} aria-hidden="true" />
          </span>
          <span>
            <span className={styles.logoRed}>uNick</span> Academy
          </span>
        </Link>

        <nav className={styles.nav} aria-label="Primary">
          {primaryNav.map((item) => {
            if (item.children) {
              return <DropdownItem key={item.label} item={item} pathname={pathname} />;
            }
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navLink} ${isActive ? styles.active : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles.actions}>
          {!hideLanguageSwitcher && <div className={styles.langSwitcher} aria-label={dict.common.languageSwitcher.label}>
            <Link
              href={switchLocalePath(pathname, "en")}
              className={`${styles.flagLink} ${"en" === locale ? styles.flagActive : ""}`}
              aria-current={"en" === locale ? "true" : undefined}
              aria-label="English"
              title="English"
            >
              <Image src="/flags/gb.svg" alt="" width={22} height={16} aria-hidden="true" />
            </Link>
            <Link
              href={switchLocalePath(pathname, "pl")}
              className={`${styles.flagLink} ${"pl" === locale ? styles.flagActive : ""}`}
              aria-current={"pl" === locale ? "true" : undefined}
              aria-label="Polski"
              title="Polski"
            >
              <Image src="/flags/pl.svg" alt="" width={22} height={16} aria-hidden="true" />
            </Link>
          </div>}
          <Link href="/login" className={styles.loginLink}>
            {dict.common.nav.login}
          </Link>
          <Button href={platformLinks.signup.href} small className={styles.ctaDesktop}>
            {dict.common.buttons.signUpShort}
          </Button>
          {showAvailabilityCta && (
            <Button href="/pl/dostepnosc" small className={styles.septemberCta}>
              <span className={styles.septemberCtaFull}>Zapisy na wrzesień</span>
              <span className={styles.septemberCtaShort}>Wrzesień</span>
            </Button>
          )}
          <button
            className={styles.menuToggle}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span />
          </button>
        </div>
      </div>

      {locale === "pl" && (
        <Link href="/voucher" className={styles.voucherMobileLink} onClick={() => setOpen(false)}>
          Vouchery świąteczne · wybierz prezent
        </Link>
      )}

      {open && (
        <div className={styles.mobilePanel}>
          {primaryNav.map((item) => {
            if (item.children) {
              const groupKey = item.label;
              const isExpanded = mobileExpanded === groupKey;
              return (
                <div key={item.label} className={styles.mobileGroup}>
                  <button
                    className={styles.mobileGroupToggle}
                    onClick={() => setMobileExpanded((current) => current === groupKey ? null : groupKey)}
                    aria-expanded={isExpanded}
                    type="button"
                  >
                    {item.label}
                    <svg className={`${styles.chevron} ${isExpanded ? styles.chevronOpen : ""}`} width="12" height="7" viewBox="0 0 10 6" fill="none" aria-hidden="true">
                      <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {isExpanded && (
                    <div className={styles.mobileSubLinks}>
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={styles.mobileSubLink}
                          onClick={() => { setOpen(false); setMobileExpanded(null); }}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={styles.mobileLink}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            );
          })}
          <div className={styles.mobileExtra}>
            {/* TYMCZASOWE (nabór wrzesień 2026) — na najwęższych ekranach (<390px)
                przycisk znika z górnego paska (patrz .septemberCta), więc zostaje
                dostępny tu, w menu hamburgera. */}
            {showAvailabilityCta && (
              <Button href="/pl/dostepnosc" variant="secondary" fullWidth onClick={() => setOpen(false)}>
                Zapisy na wrzesień
              </Button>
            )}
            <Link
              href={platformLinks.studentLogin.href}
              className={styles.mobileLink}
              onClick={() => setOpen(false)}
            >
              {dict.common.platformLinks.studentLogin}
            </Link>
            <Button href={platformLinks.signup.href} fullWidth onClick={() => setOpen(false)}>
              {dict.common.buttons.signUpShort}
            </Button>
          </div>
          {!hideLanguageSwitcher && <div className={styles.mobileLangSwitcher}>
            <Link
              href={switchLocalePath(pathname, "en")}
              className={`${styles.flagLink} ${"en" === locale ? styles.flagActive : ""}`}
              onClick={() => setOpen(false)}
              aria-current={"en" === locale ? "true" : undefined}
              aria-label="English"
            >
              <Image src="/flags/gb.svg" alt="" width={26} height={19} aria-hidden="true" />
              <span>English</span>
            </Link>
            <Link
              href={switchLocalePath(pathname, "pl")}
              className={`${styles.flagLink} ${"pl" === locale ? styles.flagActive : ""}`}
              onClick={() => setOpen(false)}
              aria-current={"pl" === locale ? "true" : undefined}
              aria-label="Polski"
            >
              <Image src="/flags/pl.svg" alt="" width={26} height={19} aria-hidden="true" />
              <span>Polski</span>
            </Link>
          </div>}
        </div>
      )}
      <span className="visually-hidden">{siteConfig.name}</span>
    </header>
  );
}
