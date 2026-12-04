import Image from "next/image";
import Reveal from "../../components/Reveal";
import SectionHeading from "../../components/SectionHeading";
import Button from "../../components/Button";
import CTASection from "../../components/CTASection";
import { buildMetadata } from "../../lib/seo";
import styles from "../../components/sections.module.css";
import own from "./TeacherAcademy.module.css";
import { teacherAcademy as t } from "./content";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return {
    ...buildMetadata({ locale, path: "/teacher-academy", title: t.meta.title, description: t.meta.description }),
    // Pre-launch: keep it out of search results until the January intake opens.
    robots: { index: false, follow: false },
  };
}

export default async function TeacherAcademyPage({ params }) {
  const { locale } = await params;
  const applyHref = `/${locale}/teacher-academy/apply`;

  return (
    <>
      <div className={`container ${styles.hero}`}>
        <Reveal as="div">
          <span className="eyebrow">{t.hero.eyebrow}</span>
          <h1 className={styles.title}>{t.hero.title}</h1>
          <p className={styles.subtitle}>{t.hero.subtitle}</p>
          <div className={styles.actions}>
            <Button href={applyHref}>{t.hero.primaryCta}</Button>
            <Button href="#inside" variant="secondary">{t.hero.secondaryCta}</Button>
          </div>
        </Reveal>
        <Reveal as="div" delay={120} className={styles.media}>
          <Image
            src="/brand/unickorn-mascot-wave.png"
            alt="The uNickorn waving hello"
            width={1024}
            height={1536}
            className={own.heroMascot}
            priority
          />
        </Reveal>
      </div>

      <section className={`section ${styles.altSection}`}>
        <div className="container">
          <SectionHeading eyebrow={t.promise.eyebrow} title={t.promise.title} />
          <Reveal as="div" className={own.narrow} style={{ marginTop: "1.5rem" }}>
            {t.promise.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.method.eyebrow} title={t.method.title} />
          <div className={styles.cardGrid} style={{ marginTop: "2rem" }}>
            {t.method.items.map((item, i) => (
              <Reveal as="div" key={item.title} delay={i * 70} className={styles.card}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="inside" className={`section ${styles.altSection}`}>
        <div className="container">
          <SectionHeading eyebrow={t.stack.eyebrow} title={t.stack.title} />
          <Reveal as="div" className={own.stack}>
            {t.stack.items.map((row) => (
              <div key={row.what} className={own.stackRow}>
                <span className={own.worry}>{row.worry}</span>
                <span className={own.what}>{row.what}</span>
                <span className={own.value}>{row.value}</span>
              </div>
            ))}
          </Reveal>
          <p className={own.stackNote}>{t.stack.note}</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.practicum.eyebrow} title={t.practicum.title} />
          <Reveal as="div" className={own.narrow} style={{ marginTop: "1.5rem" }}>
            {t.practicum.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <div className={own.callout}>{t.practicum.capacity}</div>
          </Reveal>
        </div>
      </section>

      <section className={`section ${styles.altSection}`}>
        <div className="container">
          <SectionHeading eyebrow={t.ladder.eyebrow} title={t.ladder.title} />
          <Reveal as="div" className={own.narrow} style={{ marginTop: "1.5rem" }}>
            <p>{t.ladder.text}</p>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.tiers.eyebrow} title={t.tiers.title} />
          <div className={own.tiers}>
            {t.tiers.items.map((tier, i) => (
              <Reveal
                as="div"
                key={tier.key}
                delay={i * 70}
                className={`${own.tier} ${tier.highlighted ? own.tierHighlighted : ""}`}
              >
                <h3 className={own.tierName}>{tier.name}</h3>
                <div className={own.tierPrice}>{tier.price}</div>
                <p className={own.tierTagline}>{tier.tagline}</p>
                <ul className={own.tierFeatures}>
                  {tier.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Button href={`${applyHref}?tier=${tier.key}`} variant={tier.highlighted ? "primary" : "secondary"} fullWidth>
                  {t.hero.primaryCta}
                </Button>
              </Reveal>
            ))}
          </div>
          <p className={own.stackNote}>{t.tiers.paymentPlan}</p>
        </div>
      </section>

      <section className={`section ${styles.altSection}`}>
        <div className="container">
          <SectionHeading eyebrow={t.next.eyebrow} title={t.next.title} />
          <Reveal as="div" className={own.narrow} style={{ marginTop: "1.5rem" }}>
            <p>{t.next.text}</p>
          </Reveal>
        </div>
      </section>

      <CTASection
        title={t.finalCta.title}
        subtitle={t.finalCta.subtitle}
        signupHref={applyHref}
        signupLabel={t.finalCta.button}
      />
    </>
  );
}
