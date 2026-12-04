import Reveal from "../../components/Reveal";
import SectionHeading from "../../components/SectionHeading";
import PlaceholderMedia from "../../components/PlaceholderMedia";
import ConsultationButton from "../../components/ConsultationButton";
import Button from "../../components/Button";
import CTASection from "../../components/CTASection";
import StoryCard from "../../components/cards/StoryCard";
import JsonLd from "../../components/JsonLd";
import { siteConfig } from "../../lib/site-config";
import { breadcrumbNode, webPageNode, courseNode, faqNode } from "../../lib/structured-data";
import { getDictionary } from "../../lib/dictionaries";
import { buildMetadata } from "../../lib/seo";
import styles from "../../components/sections.module.css";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return buildMetadata({ locale, path: "/adults", title: dict.adults.meta.title, description: dict.adults.meta.description });
}

export default async function AdultsPage({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  const t = dict.adults;

  const jsonLd = [
    webPageNode({ name: t.meta.title, description: t.meta.description, path: "/adults", locale }),
    breadcrumbNode([
      { name: siteConfig.name, path: `/${locale}` },
      { name: dict.common.nav.adults, path: `/${locale}/adults` },
    ]),
    {
      "@context": "https://schema.org",
      ...courseNode({
        name: t.meta.title,
        description: t.meta.description,
        path: `/${locale}/adults`,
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
            <ConsultationButton audience="adult" />
            <Button href={`/${locale}/how-we-teach`} variant="secondary">
              {dict.common.buttons.seeHowWeTeachLower}
            </Button>
          </div>
        </Reveal>
        <Reveal as="div" delay={120} className={styles.media}>
          <PlaceholderMedia tone="cream" ratio="4:3" caption={t.hero.mediaCaption} src="/photos/lekcje/dorosli.jpg" />
        </Reveal>
      </div>

      <section className={`section ${styles.altSection}`}>
        <div className={`container ${styles.split}`}>
          <Reveal as="div" className={styles.gallery}>
            {t.whyStuck.galleryCaptions.map((caption, i) => (
              <PlaceholderMedia key={caption} tone={["blue", "red", "sand", "cream"][i]} ratio="1:1" caption={caption} />
            ))}
          </Reveal>
          <Reveal as="div" delay={100} className={styles.copy}>
            <span className="eyebrow">{t.whyStuck.eyebrow}</span>
            <h2>{t.whyStuck.title}</h2>
            <p>{t.whyStuck.paragraph1}</p>
            <p>{t.whyStuck.paragraph2}</p>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.formats.eyebrow} title={t.formats.title} />
          <div className={styles.cardGrid}>
            {t.formats.items.map((item, i) => (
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
          <SectionHeading eyebrow={t.scenarios.eyebrow} title={t.scenarios.title} subtitle={t.scenarios.subtitle} />
          <div className={styles.cardGrid}>
            {t.scenarios.items.map((item, i) => (
              <Reveal as="div" key={item.title} delay={i * 70} className={styles.card}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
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

      <CTASection
        title={t.finalCta.title}
        subtitle={t.finalCta.subtitle}
        signupHref="/sign-me-up"
        signupLabel={dict.common.buttons.signUp}
        secondaryHref={`/${locale}/meet-us`}
        secondaryLabel={dict.common.buttons.meetTheTeam}
      />
    </>
  );
}
