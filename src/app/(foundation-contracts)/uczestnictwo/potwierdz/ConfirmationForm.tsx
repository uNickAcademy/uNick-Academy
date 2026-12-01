"use client";

import { useState, type FormEvent } from "react";
import { municipalityOptions } from "@/lib/foundation/options";
import type { ContractDocuments, ContractGroup } from "@/lib/foundation/contracts/model";
import { formatParticipantAddress } from "@/lib/foundation/contracts/address";
import { ConfirmationField, ConfirmationSelect } from "./ConfirmationField";

const sectionClass = "space-y-4 rounded-xl border border-slate-200 p-4 sm:p-5";
const legendClass = "px-2 text-lg font-semibold";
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
    const { street, houseNumber, ...form }: Record<string, unknown> = Object.fromEntries(data);
    form.address = formatParticipantAddress(String(street || ""), String(houseNumber || ""), String(form.town || ""));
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
        <p>Uzupełnij dane i wybierz grupę wskazaną w mailu o wstępnej kwalifikacji. Po potwierdzeniu adresu e-mail prześlemy umowę do podpisania.</p>
        <p className="text-sm text-slate-700">Pola i potwierdzenia oznaczone * są obowiązkowe.</p>
        <fieldset className={sectionClass}>
          <legend className={legendClass}>1. Dane opiekuna</legend>
          <p className="text-sm text-slate-600">Pełnoletni uczestnik wpisuje tutaj własne dane.</p>
          <ConfirmationSelect label="Osoba podpisująca" name="signerType" required defaultValue="">
              <option value="" disabled>Wybierz</option>
              <option value="parent">Rodzic</option>
              <option value="guardian">Opiekun prawny</option>
              <option value="adult">Pełnoletni uczestnik</option>
          </ConfirmationSelect>
          <div className="grid gap-4 sm:grid-cols-2">
            <ConfirmationField label="Imię opiekuna" name="signerFirstName" required maxLength={100} autoComplete="section-guardian given-name" />
            <ConfirmationField label="Nazwisko opiekuna" name="signerLastName" required maxLength={100} autoComplete="section-guardian family-name" />
            <ConfirmationField label="E-mail podany przy zgłoszeniu" name="email" type="email" required maxLength={180} autoComplete="email" />
            <ConfirmationField label="Telefon kontaktowy" name="phone" type="tel" required maxLength={30} autoComplete="tel" />
          </div>
        </fieldset>
        <fieldset className={sectionClass}>
          <legend className={legendClass}>2. Dane dziecka / uczestnika</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <ConfirmationField label="Imię uczestnika" name="participantFirstName" required maxLength={100} autoComplete="section-participant given-name" />
            <ConfirmationField label="Nazwisko uczestnika" name="participantLastName" required maxLength={100} autoComplete="section-participant family-name" />
            <ConfirmationField label="Data urodzenia" name="birthDate" type="date" required autoComplete="section-participant bday" />
            <ConfirmationSelect label="Płeć uczestnika (do formularza LGD)" name="sex" required defaultValue="">
              <option value="" disabled>Wybierz</option>
              <option value="K">Kobieta lub dziewczynka</option>
              <option value="M">Mężczyzna lub chłopiec</option>
            </ConfirmationSelect>
          </div>
          <ConfirmationSelect label="Grupa" name="groupId" required defaultValue="">
            <option value="" disabled>Wybierz grupę</option>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
          </ConfirmationSelect>
        </fieldset>
        <fieldset className={sectionClass}>
          <legend className={legendClass}>3. Adres zamieszkania uczestnika</legend>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <ConfirmationField label="Ulica (jeśli jest)" name="street" maxLength={150} autoComplete="off" />
            <ConfirmationField label="Numer domu / lokalu" name="houseNumber" required maxLength={40} placeholder="np. 23A/2" autoComplete="off" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ConfirmationField label="Miejscowość" name="town" required maxLength={120} autoComplete="address-level2" />
            <ConfirmationSelect label="Gmina" name="municipality" required defaultValue="">
              <option value="" disabled>Wybierz gminę</option>
              {municipalityOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </ConfirmationSelect>
          </div>
        </fieldset>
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
          <div className="max-w-64"><ConfirmationField label="Sześciocyfrowy kod z maila" name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} /></div>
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
