import Link from "next/link";
import { Fragment } from "react";
import Button from "../../../components/Button";
import SectionHeading from "../../../components/SectionHeading";
import { createClient } from "@/lib/supabase/server";
import { buildMetadata } from "../../../lib/seo";
import styles from "../../../components/sections.module.css";
import own from "./Guide.module.css";
import { guideSections } from "./guide-content";
import { libraryCatalogue } from "./library-catalogue";

export const dynamic = "force-dynamic";

// Access comes from practicum_applications for now: an admin moves the
// application to "accepted" (or later) once payment is confirmed. When the
// purchase record is decided at the checkout step, only hasAccess() changes.
const ACTIVE_STATUSES = ["accepted", "matched", "active", "graduated"];
const LIBRARY_TIERS = ["full", "mentored", "beta"];
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return {
    ...buildMetadata({ locale, path: "/teacher-academy/guide", title: "Your guide | The Shameless English Teacher", description: "The uNick method guide and lesson library." }),
    robots: { index: false, follow: false },
  };
}

async function loadAccess() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { state: "signed-out" };
    // RLS only returns the signed-in person's own applications.
    const { data } = await supabase
      .from("practicum_applications")
      .select("tier, status, intake")
      .eq("profile_id", user.id)
      .in("status", ACTIVE_STATUSES)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return { state: "no-access" };
    return { state: "ok", tier: data.tier, library: LIBRARY_TIERS.includes(data.tier) };
  } catch {
    return { state: "no-access" };
  }
}

// Turns **bold** in guide text into <strong>.
function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>
  );
}

function Block({ block }) {
  if (block.type === "h3") return <h3 className={own.h3}>{block.text}</h3>;
  if (block.type === "h4") return <h4 className={own.h4}>{block.text}</h4>;
  if (block.type === "table") {
    return (
      <div className={own.tableWrap}>
        <table className={own.table}>
          <thead>
            <tr>{block.head.map((h) => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {block.rows.map((r) => (
              <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <p><Rich text={block.text} /></p>;
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function Library() {
  const topics = [...new Set(libraryCatalogue.map((l) => l.topic))].sort();
  return (
    <section id="library" className={own.chapter}>
      <h2>The lesson library</h2>
      <p className={own.muted}>
        {libraryCatalogue.length} ready-to-teach files, sorted by topic and level. Downloads are being added, so some titles may not open yet.
      </p>
      {topics.map((topic) => {
        const items = libraryCatalogue
          .filter((l) => l.topic === topic)
          .sort((a, b) => LEVELS.indexOf(a.cefr_level) - LEVELS.indexOf(b.cefr_level) || a.title.localeCompare(b.title));
        return (
          <details key={topic} className={own.topic}>
            <summary>
              {topic} <span className={own.count}>{items.length}</span>
            </summary>
            <ul className={own.lessonList}>
              {items.map((l) => (
                <li key={l.storage_path}>
                  <span className={own.level}>{l.cefr_level}</span>
                  <span>{l.title}</span>
                  {l.variant !== "single" && <span className={own.variant}>{l.variant}</span>}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

export default async function GuidePage({ params }) {
  const { locale } = await params;
  const access = await loadAccess();

  if (access.state !== "ok") {
    const signedOut = access.state === "signed-out";
    return (
      <section className="section">
        <div className={`container ${own.gate}`}>
          <SectionHeading
            eyebrow="The Shameless English Teacher"
            title={signedOut ? "Sign in to read your guide" : "Your access isn't active yet"}
            subtitle={
              signedOut
                ? "Use the email you joined with. If you haven't set a password yet, use \"Forgot password\" on the sign in page."
                : "We switch it on as soon as your place is confirmed. If you think this is a mistake, just reply to any of our emails."
            }
            center
          />
          <div className={own.gateActions}>
            {signedOut ? (
              <Button href="/login">Sign in</Button>
            ) : (
              <Button href={`/${locale}/contact`}>Contact us</Button>
            )}
            <Button href={`/${locale}/teacher-academy`} variant="secondary">Back to the programme</Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className={`container ${own.layout}`}>
      <nav className={own.toc} aria-label="Guide contents">
        <span className="eyebrow">Your guide</span>
        <ol>
          {guideSections.map((s) => (
            <li key={s.title}><a href={`#${slug(s.title)}`}>{s.title}</a></li>
          ))}
          {access.library && <li><a href="#library">The lesson library</a></li>}
        </ol>
      </nav>

      <article className={own.article}>
        <header className={own.header}>
          <span className="eyebrow">uNick Teacher Academy</span>
          <h1 className={styles.title}>The Shameless English Teacher</h1>
          <p>Welcome in. Read it in order the first time, then come back to whichever part you need before a lesson. Your mentor will refer to these sections in feedback.</p>
        </header>

        {guideSections.map((s) => (
          <section key={s.title} id={slug(s.title)} className={own.chapter}>
            <h2>{s.title}</h2>
            {s.blocks.map((b, i) => <Block key={i} block={b} />)}
          </section>
        ))}

        {access.library ? (
          <Library />
        ) : (
          <section className={own.chapter}>
            <h2>The lesson library</h2>
            <p className={own.muted}>
              The full library of 100+ ready-to-teach plans comes with the Full and Mentored tiers.{" "}
              <Link href={`/${locale}/teacher-academy#inside`}>See what&apos;s included</Link>.
            </p>
          </section>
        )}
      </article>
    </div>
  );
}
