import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/server";
import { configurationIssue, contractDocuments } from "@/lib/foundation/contracts/documents";
import { CONFIRMATION_CAMPAIGN } from "@/lib/foundation/contracts/mailing";
import type { ContractGroup } from "@/lib/foundation/contracts/model";
import { readContractSettings } from "@/lib/foundation/contracts/settings";
import ConfirmationForm from "./ConfirmationForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Potwierdź udział | Kreatorzy Przyszłości",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page() {
  const db = createAdminClient();
  const [settings, { data, error }] = await Promise.all([
    readContractSettings(db),
    db.from("foundation_confirmation_mailings")
      .select("invitation:foundation_contract_invites!inner(groups)")
      .eq("campaign", CONFIRMATION_CAMPAIGN).eq("status", "sent")
      .is("invitation.revoked_at", null)
      .gt("invitation.expires_at", new Date().toISOString()),
  ]);
  const assignments = ((data ?? []) as unknown as {
    invitation: { groups: ContractGroup[] };
  }[]).flatMap(({ invitation }) => invitation.groups);
  const groups = [...new Map(assignments.map((group) => [group.id, group])).values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((group) => ({ ...group, label: `${group.title} — ${group.location}, ${group.schedule.split(" · ")[0]}` }));
  const ready = !configurationIssue(settings) && !!process.env.RESEND_API_KEY && !error && groups.length > 0;
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 text-slate-900">
      <h1 className="text-3xl font-semibold">Potwierdź udział w Kreatorach Przyszłości</h1>
      {ready ? (
        <ConfirmationForm groups={groups} documents={contractDocuments(settings, { paperOnly: true })} />
      ) : (
        <p className="mt-5">
          Potwierdzenia przez ten formularz są obecnie niedostępne. Skorzystaj z indywidualnego linku z maila
          o wstępnej kwalifikacji lub napisz do nas na{" "}
          <a className="underline" href="mailto:hello@unick-academy.pl">hello@unick-academy.pl</a>.
        </p>
      )}
    </main>
  );
}
