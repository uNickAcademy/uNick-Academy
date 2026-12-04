"use client";

import { useState } from "react";
import Button from "./Button";
import UNickorn from "./UNickorn";
import ConsentCheckboxes from "./ConsentCheckboxes";
import styles from "./ContactForm.module.css";

export default function TeacherApplicationForm({ dict, locale }) {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const t = dict.teachersZone.applicationForm;
  const fields = dict.common.formFields;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    const data = new FormData(e.target);

    try {
      const res = await fetch("/api/teacher-application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: data.get("fullName"),
          email: data.get("email"),
          phone: data.get("phone"),
          city: data.get("city"),
          experience: data.get("experience"),
          motivation: data.get("motivation"),
          videoUrl: data.get("videoUrl"),
          locale,
        }),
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

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="teacher-full-name">
            {t.fullName}
          </label>
          <input
            id="teacher-full-name"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            className={styles.input}
            placeholder={t.fullNamePlaceholder}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="teacher-email">
            {fields.email}
          </label>
          <input
            id="teacher-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={styles.input}
            placeholder={fields.emailPlaceholder}
          />
        </div>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="teacher-phone">
            {fields.phone}
          </label>
          <input
            id="teacher-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            className={styles.input}
            placeholder={fields.phonePlaceholder}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="teacher-city">
            {t.city}
          </label>
          <input
            id="teacher-city"
            name="city"
            type="text"
            className={styles.input}
            placeholder={t.cityPlaceholder}
          />
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="teacher-experience">
          {t.experience}
        </label>
        <textarea
          id="teacher-experience"
          name="experience"
          className={styles.textarea}
          placeholder={t.experiencePlaceholder}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="teacher-motivation">
          {t.motivation}
        </label>
        <textarea
          id="teacher-motivation"
          name="motivation"
          required
          className={styles.textarea}
          placeholder={t.motivationPlaceholder}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="teacher-video-url">
          {t.videoUrl}
        </label>
        <input
          id="teacher-video-url"
          name="videoUrl"
          type="url"
          className={styles.input}
          placeholder={t.videoUrlPlaceholder}
        />
        <span style={{ fontSize: 13, color: "var(--color-ink-soft)" }}>{t.videoUrlHelp}</span>
      </div>

      <ConsentCheckboxes locale={locale} dict={dict} />

      <Button type="submit" variant="primary" fullWidth disabled={submitting}>
        {submitting ? "..." : t.submit}
      </Button>
    </form>
  );
}
