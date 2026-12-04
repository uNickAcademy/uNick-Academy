import Reveal from "../../components/Reveal";
import SectionHeading from "../../components/SectionHeading";
import PlaceholderMedia from "../../components/PlaceholderMedia";
import VideoEmbed from "../../components/VideoEmbed";
import ClassesShowcase from "../../components/ClassesShowcase";
import ConsultationButton from "../../components/ConsultationButton";
import CTASection from "../../components/CTASection";
import PrincipleCard from "../../components/cards/PrincipleCard";
import JsonLd from "../../components/JsonLd";
import { siteConfig } from "../../lib/site-config";
import { breadcrumbNode, webPageNode } from "../../lib/structured-data";
import { getDictionary } from "../../lib/dictionaries";
import { buildMetadata } from "../../lib/seo";
import styles from "../../components/sections.module.css";

// Sekcja zapisów osadza formularze ActiveNow, które wczytują się po stronie
// przeglądarki, więc sama strona może być prerenderowana jak reszta marketingu.

const ICONS = ["chat", "mic", "book", "spark", "globe", "target", "compass", "heart", "smile"];

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return buildMetadata({ locale, path: "/how-we-teach", title: dict.howWeTeach.meta.title, description: dict.howWeTeach.meta.description });
}

export default async function HowWeTeachPage({ params }) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  const t = dict.howWeTeach;

  const jsonLd = [
    webPageNode({ name: t.meta.title, description: t.meta.description, path: "/how-we-teach", locale }),
    breadcrumbNode([
      { name: siteConfig.name, path: `/${locale}` },
      { name: dict.common.nav.howWeTeach, path: `/${locale}/how-we-teach` },
    ]),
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
            <ConsultationButton />
          </div>
        </Reveal>
        <Reveal as="div" delay={120} className={styles.media}>
          <VideoEmbed id="3X5nm93gqzE" title={t.hero.mediaCaption} caption={t.hero.mediaCaption} />
        </Reveal>
      </div>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow={t.principles.eyebrow} title={t.principles.title} subtitle={t.principles.subtitle} />
          <div>
            {t.principles.items.map((p, i) => (
              <Reveal as="div" key={p.title} delay={Math.min(i * 50, 300)}>
                <PrincipleCard icon={ICONS[i]} title={p.title} text={p.text} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className={`section ${styles.altSection}`}>
        <div className={`container ${styles.split}`}>
          <Reveal as="div" className={styles.gallery}>
            {t.inPractice.galleryCaptions.map((caption, i) => (
              <PlaceholderMedia
                key={caption}
                tone={["red", "cream", "sand", "blue"][i]}
                ratio="1:1"
                caption={caption}
                src={["/photos/lekcje/dzieci.jpg", "/photos/lekcje/mlodziez.jpg", "/photos/lekcje/firmy.jpg", "/photos/lekcje/dorosli.jpg"][i]}
              />
            ))}
          </Reveal>
          <Reveal as="div" delay={100} className={styles.copy}>
            <span className="eyebrow">{t.inPractice.eyebrow}</span>
            <h2>{t.inPractice.title}</h2>
            <p>{t.inPractice.paragraph1}</p>
            <p>{t.inPractice.paragraph2}</p>
          </Reveal>
        </div>
      </section>

      <ClassesShowcase t={t.classes} />

      <CTASection
        title={t.finalCta.title}
        subtitle={t.finalCta.subtitle}
        signupHref="/sign-me-up"
        signupLabel={dict.common.buttons.signUp}
      />
    </>
  );
}
