"use client";

import { useState } from "react";
import Button from "./Button";
import UNickorn from "./UNickorn";
import ConsentCheckboxes from "./ConsentCheckboxes";
import styles from "./ContactForm.module.css";

export default function TeachersAcademyWaitlistForm({ dict, locale }) {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const t = dict.teachersAcademy.waitlistForm;
  const fields = dict.common.formFields;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    const email = new FormData(e.target).get("email");

    try {
      const res = await fetch("/api/teachers-academy-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale }),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Submission failed");
      }

      setSubmitted(true);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className={`${styles.form} ${styles.success}`}>
        <UNickorn variant="trophy" size={84} />
        <h2 className={styles.successTitle}>{t.success.title}</h2>
        <p className={styles.successText}>{t.success.text}</p>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {submitError && (
        <p style={{ color: "var(--color-red)", fontSize: 14, marginBottom: 12 }}>
          {submitError}
        </p>
      )}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="waitlist-email">
          {fields.email}
        </label>
        <input
          id="waitlist-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className={styles.input}
          placeholder={fields.emailPlaceholder}
        />
      </div>

      <ConsentCheckboxes locale={locale} dict={dict} />

      <Button type="submit" variant="primary" fullWidth disabled={submitting}>
        {submitting ? "..." : t.submit}
      </Button>
    </form>
  );
}
