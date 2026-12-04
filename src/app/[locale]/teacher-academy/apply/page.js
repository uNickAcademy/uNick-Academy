import Link from "next/link";
import SectionHeading from "../../../components/SectionHeading";
import { buildMetadata } from "../../../lib/seo";
import ApplyForm from "./ApplyForm";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return {
    ...buildMetadata({
      locale,
      path: "/teacher-academy/apply",
      title: "Join the waitlist | The Shameless English Teacher",
      description: "Apply for a place in the next uNick Teacher Academy intake.",
    }),
    robots: { index: false, follow: false },
  };
}

export default async function ApplyPage({ params, searchParams }) {
  const { locale } = await params;
  const sp = await searchParams;
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 760 }}>
        <SectionHeading
          eyebrow="uNick Teacher Academy"
          title="Join the waitlist for the January intake"
          subtitle="Places are limited because we mentor in small groups. Tell us a little about you and we'll be in touch first when they open."
        />
        <div style={{ marginTop: "2rem" }}>
          <ApplyForm initialTier={typeof sp?.tier === "string" ? sp.tier : undefined} />
        </div>
        <p style={{ marginTop: "1.5rem", fontSize: 14 }}>
          <Link href={`/${locale}/teacher-academy`}>Back to the programme</Link>
        </p>
      </div>
    </section>
  );
}
