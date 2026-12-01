"use client";

import { useState, type FormEvent } from "react";
import { municipalityOptions } from "@/lib/foundation/options";
import type { ContractDocuments, ContractGroup } from "@/lib/foundation/contracts/model";

const fieldClass = "mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2";
const fields = [
  { name: "participantFirstName", label: "Imię uczestnika" },
  { name: "participantLastName", label: "Nazwisko uczestnika" },
  { name: "birthDate", label: "Data urodzenia", type: "date" },
  { name: "town", label: "Miejscowość zamieszkania" },
  { name: "address", label: "Adres zamieszkania uczestnika", placeholder: "Ulica i numer, kod pocztowy, miejscowość" },
  { name: "signerFirstName", label: "Imię osoby podpisującej" },
  { name: "signerLastName", label: "Nazwisko osoby podpisującej" },
  { name: "email", label: "Adres e-mail użyty przy zgłoszeniu", type: "email" },
  { name: "phone", label: "Telefon kontaktowy", type: "tel" },
];
const checks = [
  ["participationAccepted", "Potwierdzam udział w wybranej grupie i akceptuję warunki udziału."],
  ["residenceConfirmed", "Potwierdzam, że uczestnik mieszka we wskazanej gminie."],
  ["authorityConfirmed", "Potwierdzam, że mogę podpisać umowę."],
  ["privacyAcknowledged", "Potwierdzam zapoznanie się z informacją o przetwarzaniu danych."],
  ["accessibilityContact", "Proszę o kontakt w sprawie dostępności zajęć (opcjonalnie)."],
] as const;

export default function ConfirmationForm({ groups, documents }: {
  groups: (ContractGroup & { label: string })[];
  documents: ContractDocuments;
}) {
  const [verification, setVerification] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function request(action: "code" | "confirm", form: Record<string, unknown>, code?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/foundation-contract/public-confirmation", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, form: action === "code" ? {
          participantFirstName: form.participantFirstName,
          participantLastName: form.participantLastName,
          email: form.email,
          groupId: form.groupId,
        } : form, code }),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error || "Spróbuj ponownie.");
        return;
      }
      if (action === "code") setVerification(form);
      else setSubmitted(true);
    } catch {
      setError("Sprawdź połączenie i spróbuj ponownie.");
    } finally {
      setBusy(false);
    }
  }

  async function submitDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const form: Record<string, unknown> = Object.fromEntries(data);
    for (const [name] of checks) form[name] = data.has(name);
    await request("code", form);
  }

  if (submitted) return (
    <p role="status" className="mt-6 rounded-lg bg-emerald-50 p-4">
      Udział został potwierdzony, a umowa wysłana na podany adres e-mail.
      Prosimy ją wydrukować, podpisać i przynieść na pierwsze zajęcia.
    </p>
  );

  return (
    <>
      <form onSubmit={submitDetails} hidden={!!verification} className="mt-5 space-y-5">
        <p>Wybierz grupę wskazaną w mailu o wstępnej kwalifikacji i uzupełnij dane. Po potwierdzeniu adresu e-mail prześlemy umowę do podpisania.</p>
        <label className="block">
          Grupa
          <select name="groupId" required defaultValue="" className={fieldClass}>
            <option value="" disabled>Wybierz grupę</option>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(({ name, label, type, placeholder }) => (
            <label key={name} className="block">
              {label}
              <input required name={name} type={type || "text"} placeholder={placeholder} className={fieldClass}
                maxLength={name === "address" ? 500 : name === "email" ? 180 : 100}
                autoComplete={name === "address" ? "street-address" : type === "email" || type === "tel" ? type : "off"} />
            </label>
          ))}
          <label className="block">
            Gmina zamieszkania
            <select name="municipality" required defaultValue="" className={fieldClass}>
              <option value="" disabled>Wybierz gminę</option>
              {municipalityOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block">
            Osoba podpisująca
            <select name="signerType" required defaultValue="" className={fieldClass}>
              <option value="" disabled>Wybierz</option>
              <option value="parent">Rodzic</option>
              <option value="guardian">Opiekun prawny</option>
              <option value="adult">Pełnoletni uczestnik</option>
            </select>
          </label>
          <label className="block">
            Płeć uczestnika (do formularza LGD)
            <select name="sex" required defaultValue="" className={fieldClass}>
              <option value="" disabled>Wybierz</option>
              <option value="K">Kobieta lub dziewczynka</option>
              <option value="M">Mężczyzna lub chłopiec</option>
            </select>
          </label>
        </div>
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer">Warunki udziału i informacje o danych</summary>
          <div className="mt-3 space-y-3 text-sm">
            {[...documents.terms, ...documents.privacy].map((item, i) => <p key={i}>{item}</p>)}
            {documents.lgdPrivacy && <>
              <h2 className="font-semibold">Informacja o danych przekazywanych LGD Dolina Samy</h2>
              <p className="whitespace-pre-line">{documents.lgdPrivacy}</p>
            </>}
            <p><a className="underline" href={documents.lgdNotice}>Dokumenty naboru LGD</a></p>
            <p><a className="underline" href={documents.regionalNotice}>Informacja Województwa Wielkopolskiego</a></p>
          </div>
        </details>
        <div className="space-y-2">
          <p className="text-sm text-slate-700">Potwierdzenia oznaczone * są obowiązkowe.</p>
          {checks.map(([name, label]) => (
            <label key={name} className="flex items-start gap-2">
              <input type="checkbox" name={name} required={name !== "accessibilityContact"} className="mt-1" />
              <span>{label}{name !== "accessibilityContact" && <span aria-hidden="true" className="text-red-800"> *</span>}</span>
            </label>
          ))}
        </div>
        <button disabled={busy} className="rounded-lg bg-slate-900 px-5 py-2 text-white disabled:opacity-60">
          {busy ? "Wysyłanie…" : "Wyślij kod na mój e-mail"}
        </button>
      </form>
      {verification && (
        <form className="mt-6 space-y-4" onSubmit={(event) => {
          event.preventDefault();
          const code = String(new FormData(event.currentTarget).get("code") || "");
          void request("confirm", verification, code);
        }}>
          <p>Jeśli dane odpowiadają zgłoszeniu, kod dotrze na podany adres e-mail. Sprawdź też folder spam.</p>
          <label className="block max-w-64">
            Sześciocyfrowy kod z maila
            <input required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className={fieldClass} />
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <button disabled={busy} className="rounded-lg bg-slate-900 px-5 py-2 text-white disabled:opacity-60">Potwierdź udział i wyślij umowę</button>
            <button type="button" disabled={busy} className="underline" onClick={() => { setVerification(null); setError(""); }}>Wróć do danych</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-4 text-red-800">{error}</p>}
    </>
  );
}
