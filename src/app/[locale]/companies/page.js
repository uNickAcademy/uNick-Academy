import Reveal from "../../components/Reveal";
import SectionHeading from "../../components/SectionHeading";
import PlaceholderMedia from "../../components/PlaceholderMedia";
import ConsultationButton from "../../components/ConsultationButton";
import Button from "../../components/Button";
import CTASection from "../../components/CTASection";
import StoryCard from "../../components/cards/StoryCard";
import B2bInquiryFormSection from "../../components/B2bInquiryFormSection";
import JsonLd from "../../components/JsonLd";
import { siteConfig } from "../../lib/site-config";
import { breadcrumbNode, webPageNode, courseNode, faqNode } from "../../lib/structured-data";
import { getDictionary } from "../../lib/dictionaries";
import { buildMetadata } from "../../lib/seo";
import styles from "../../components/sections.module.css";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return buildMetadata({ locale, path: "/companies", title: dict.companies.meta.title, description: dict.companies.meta.description });
}

export default async function CompaniesPage({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  const t = dict.companies;

  const jsonLd = [
    webPageNode({ name: t.meta.title, description: t.meta.description, path: "/companies", locale }),
    breadcrumbNode([
      { name: siteConfig.name, path: `/${locale}` },
      { name: dict.common.nav.companies, path: `/${locale}/companies` },
    ]),
    {
      "@context": "https://schema.org",
      ...courseNode({
        name: t.meta.title,
        description: t.meta.description,
        path: `/${locale}/companies`,
        courseMode: ["onsite", "online"],
      }),
    },
    faqNode(t.faq.items.map((i) => ({ question: i.title, answer: i.text }))),
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className={`container ${styles.hero}`}>
        <Reveal as="div">
          <span className="eyebrow">{t.hero.eyebrow}</span>
          <h1 className={styles.title}>
            {t.hero.titleStart}
            <span className={styles.accent}>{t.hero.titleAccent}</span>
            {t.hero.titleEnd}
          </h1>
          <p className={styles.subtitle}>{t.hero.subtitle}</p>
          <div className={styles.actions}>
            <ConsultationButton audience="company" />
            <Button href={`/${locale}/how-we-teach`} variant="secondary">
              {dict.common.buttons.seeHowWeTeachLower}
            </Button>
          </div>
        </Reveal>
        <Reveal as="div" delay={120} className={styles.media}>
          <PlaceholderMedia tone="sand" ratio="4:3" caption={t.hero.mediaCaption} src="/photos/lekcje/firmy.jpg" />
        </Reveal>
      </div>

      <section className={`section ${styles.altSection}`}>
        <div className={`container ${styles.split}`}>
          <Reveal as="div" className={styles.copy}>
            <span className="eyebrow">{t.whyNotWork.eyebrow}</span>
            <h2>{t.whyNotWork.title}</h2>
            <p>{t.whyNotWork.paragraph1}</p>
            <p>{t.whyNotWork.paragraph2}</p>
          </Reveal>
          <Reveal as="div" delay={100} className={styles.gallery}>
            {t.whyNotWork.galleryCaptions.map((caption, i) => (
              <PlaceholderMedia key={caption} tone={["blue", "red", "cream", "sand"][i]} ratio="1:1" caption={caption} />
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.offers.eyebrow} title={t.offers.title} />
          <div className={styles.cardGrid}>
            {t.offers.items.map((item, i) => (
              <Reveal as="div" key={item.title} delay={i * 70} className={styles.card}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className={`section ${styles.altSection}`}>
        <div className="container">
          <SectionHeading eyebrow={t.process.eyebrow} title={t.process.title} />
          <div className={styles.stepList}>
            {t.process.items.map((item, i) => (
              <Reveal as="div" key={item.title} delay={i * 60} className={styles.step}>
                <span className={styles.stepNumber}>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className={styles.stepTitle}>{item.title}</h3>
                  <p className={styles.stepText}>{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.stories.eyebrow} title={t.stories.title} />
          <div className={styles.cardGrid}>
            {t.stories.items.map((story, i) => (
              <Reveal as="div" key={story.who} delay={i * 70}>
                <StoryCard {...story} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className={`section ${styles.altSection}`}>
        <div className="container">
          <SectionHeading eyebrow={t.faq.eyebrow} title={t.faq.title} subtitle={t.faq.subtitle} />
          <div className={styles.cardGrid}>
            {t.faq.items.map((item, i) => (
              <Reveal as="div" key={item.title} delay={i * 70} className={styles.card}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Formularz zapytania firmowego. Wcześniej żył pod /dla-firm, który jest
          zasłonięty przekierowaniem 301 na tę stronę — czyli był nieosiągalny,
          a firma nie miała jak zostawić zapytania. */}
      <B2bInquiryFormSection locale={locale} />

      <CTASection
        title={t.finalCta.title}
        subtitle={t.finalCta.subtitle}
        signupHref="#zapytanie-firmowe"
        signupLabel="Zostaw zapytanie"
        secondaryHref={`/${locale}/contact`}
        secondaryLabel={dict.common.buttons.contactUs}
        showUnicorn={false}
      />
    </>
  );
}
