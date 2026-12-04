import Reveal from "../../components/Reveal";
import SectionHeading from "../../components/SectionHeading";
import TeachersAcademyWaitlistForm from "../../components/TeachersAcademyWaitlistForm";
import { getDictionary } from "../../lib/dictionaries";
import { buildMetadata } from "../../lib/seo";
import styles from "../../components/sections.module.css";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return buildMetadata({
    locale,
    path: "/teachers-academy",
    title: dict.teachersAcademy.meta.title,
    description: dict.teachersAcademy.meta.description,
  });
}

export default async function TeachersAcademyPage({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  const t = dict.teachersAcademy;

  return (
    <>
      <div className={`container ${styles.hero}`}>
        <Reveal as="div">
          <span className="eyebrow">{t.hero.eyebrow}</span>
          <h1 className={styles.title}>
            {t.hero.titleStart}
            <span className={styles.accent}>{t.hero.titleAccent}</span>
          </h1>
          <p className={styles.subtitle}>{t.hero.subtitle}</p>
        </Reveal>
      </div>

      <section className="section container">
        <Reveal as="div">
          <SectionHeading eyebrow={t.whatToExpect.eyebrow} title={t.whatToExpect.title} center />
          <div className={styles.cardGrid} style={{ marginTop: "2rem" }}>
            {t.whatToExpect.items.map((item) => (
              <div key={item.title} className={styles.card}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      <section className={`section ${styles.altSection}`}>
        <div className="container">
          <Reveal as="div">
            <SectionHeading eyebrow={t.waitlist.eyebrow} title={t.waitlist.title} subtitle={t.waitlist.subtitle} center />
            <div style={{ maxWidth: 480, margin: "2rem auto 0" }}>
              <TeachersAcademyWaitlistForm dict={dict} locale={locale} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
