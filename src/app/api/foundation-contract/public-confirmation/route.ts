import { createHash, createHmac, randomInt } from "node:crypto";
import { NextRequest } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { configurationIssue, contractDocuments } from "@/lib/foundation/contracts/documents";
import { validateDetails } from "@/lib/foundation/contracts/details";
import { CONFIRMATION_CAMPAIGN, CONFIRMATION_SENDER } from "@/lib/foundation/contracts/mailing";
import { validateParticipant, type ContractInvitation } from "@/lib/foundation/contracts/model";
import { generateContractPdf } from "@/lib/foundation/contracts/pdf";
import { normalizeParticipantName, publicCodeRequestSchema, publicConfirmationSchema } from "@/lib/foundation/contracts/public-confirmation";
import { json, readBody } from "@/lib/foundation/contracts/server";
import { readContractSettings } from "@/lib/foundation/contracts/settings";
import { correctedContractSchedule } from "@/lib/foundation/contracts/schedule-correction";

export const runtime = "nodejs";

const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("code"), form: publicCodeRequestSchema }),
  z.object({ action: z.literal("confirm"), form: publicConfirmationSchema, code: z.string().regex(/^\d{6}$/) }),
]);
const codeError = "Kod jest nieprawidłowy lub wygasł. Sprawdź dane albo poproś o nowy kod.";
const saveError = "Nie udało się zakończyć potwierdzenia. Spróbuj ponownie.";

export async function POST(request: NextRequest) {
  try {
    const input = requestSchema.safeParse(await readBody(request));
    if (!input.success) return json({ error: "Sprawdź dane w formularzu." }, 400);
    const { action, form } = input.data;
    const db = createAdminClient();
    const settings = await readContractSettings(db);
    const mailKey = process.env.RESEND_API_KEY;
    const codeKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (configurationIssue(settings) || !mailKey || !codeKey)
      return json({ error: "Skontaktuj się z Fundacją pod adresem hello@unick-academy.pl." }, 503);

    const { data: mailings, error: mailingError } = await db
      .from("foundation_confirmation_mailings")
      .select("to_email, invitation:foundation_contract_invites!inner(id,declaration_id,participant_label,groups,first_support,last_support,created_at,expires_at,revoked_at)")
      .eq("campaign", CONFIRMATION_CAMPAIGN)
      .eq("status", "sent")
      .ilike("to_email", form.email.replace(/[\\%_*]/g, "\\$&"))
      .is("invitation.revoked_at", null)
      .gt("invitation.expires_at", new Date().toISOString());
    if (mailingError) return json({ error: saveError }, 503);
    const label = normalizeParticipantName(`${form.participantFirstName} ${form.participantLastName}`);
    const candidates = ((mailings ?? []) as unknown as {
      to_email: string;
      invitation: Omit<ContractInvitation, "documents">;
    }[]).filter(({ invitation, to_email }) =>
      to_email.trim().toLowerCase() === form.email.toLowerCase() &&
      normalizeParticipantName(invitation.participant_label) === label &&
      invitation.groups.length === 1 && invitation.groups[0].id === form.groupId);
    if (candidates.length !== 1)
      return action === "code" ? json({ ok: true }) : json({ error: codeError }, 400);

    const { invitation, to_email: recipient } = candidates[0];
    const hashCode = (code: string) => createHmac("sha256", codeKey)
      .update(`${invitation.id}:${code}`).digest("hex");
    const resend = new Resend(mailKey);
    if (action === "code") {
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      const { data: issued, error } = await db.rpc("foundation_issue_public_code", {
        p_invite: invitation.id,
        p_hash: hashCode(code),
      });
      if (error) return json({ error: saveError }, 503);
      if (issued) {
        const result = await resend.emails.send({
          from: CONFIRMATION_SENDER,
          to: recipient,
          subject: "Kreatorzy Przyszłości – kod potwierdzający adres e-mail",
          text: `Dzień dobry,\n\nTwój kod do formularza potwierdzenia udziału to ${code}. Jest ważny przez 15 minut.\n\nuNick Academy Foundation`,
        });
        if (result.error) return json({ error: "Nie udało się wysłać kodu. Spróbuj ponownie za kilka minut." }, 503);
      }
      return json({ ok: true });
    }

    const p_hash = hashCode(input.data.code);
    const { data: checked, error: checkError } = await db.rpc("foundation_check_public_code", {
      p_invite: invitation.id, p_hash,
    });
    if (checkError) return json({ error: saveError }, 503);
    if (!checked) return json({ error: codeError }, 400);

    const documents = contractDocuments(settings, { paperOnly: true });
    const snapshot: ContractInvitation = { ...invitation, documents };
    const generatedAt = new Date();
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(generatedAt);
    const { groupId, address, ...fields } = input.data.form;
    // The verified code replaces the individual link; validators still share the same schema.
    const token = "0".repeat(43);
    const participant = validateParticipant({ ...fields, token, email: recipient }, snapshot, today);
    if (!participant.ok) return json({ error: participant.error }, 400);
    const details = validateDetails({
      token, birthDate: fields.birthDate, address,
      participantFirstName: fields.participantFirstName, participantLastName: fields.participantLastName,
      municipality: fields.municipality, contactRole: fields.signerType,
      contactFirstName: fields.signerFirstName, contactLastName: fields.signerLastName,
      email: recipient, phone: fields.phone,
    }, snapshot, today);
    if (!details.ok) return json({ error: details.error }, 400);

    const participantData = { ...participant.data, address: details.data.address };
    const pdf = Buffer.from(await generateContractPdf(participantData, snapshot, generatedAt.toISOString()));
    const { data: submissionId, error: save } = await db.rpc("foundation_save_public_confirmation", {
      p_invite: invitation.id, p_hash, p_group: groupId,
      p_participant: participantData, p_details: details.data,
      p_snapshot: snapshot, p_pdf: pdf.toString("base64"), p_sha: createHash("sha256").update(pdf).digest("hex"),
    });
    if (save || !submissionId) return json({ error: saveError }, 503);

    const [{ data: saved, error: savedError }, { data: delivery, error: deliveryError }] = await Promise.all([
      db.from("foundation_contract_submissions").select("pdf_base64, snapshot, participant").eq("id", submissionId).single(),
      db.from("foundation_public_confirmation_codes").select("delivered_at").eq("invite_id", invitation.id).single(),
    ]);
    const mailError = "Potwierdzenie zapisane. Wysyłka PDF się nie powiodła. Spróbuj ponownie tym samym kodem lub napisz do Fundacji.";
    if (savedError || deliveryError || !saved) return json({ error: mailError }, 503);
    if (saved.snapshot.documents.paperOnly !== true || saved.participant.email !== recipient)
      return json({ error: "Umowa jest już zapisana. Skontaktuj się z Fundacją, aby otrzymać swój egzemplarz." }, 409);
    if (correctedContractSchedule(saved.snapshot as ContractInvitation))
      return json({ error: "Wcześniejsza umowa zawierała błędne godziny zajęć w Kaźmierzu. Fundacja udostępni poprawioną wersję — napisz na hello@unick-academy.pl." }, 409);
    if (!delivery?.delivered_at) {
      const result = await resend.emails.send({
        from: CONFIRMATION_SENDER,
        to: recipient,
        replyTo: "hello@unick-academy.pl",
        subject: "Kreatorzy Przyszłości – umowa do podpisania",
        text: "Dzień dobry,\n\ndziękujemy za potwierdzenie udziału w Kreatorach Przyszłości. W załączniku przesyłamy uzupełnioną umowę. Prosimy ją wydrukować, podpisać i przynieść podpisany oryginał na pierwsze zajęcia.\n\nDo zobaczenia!\nZespół uNick Academy Foundation",
        attachments: [{ filename: "Umowa-Kreatorzy-Przyszlosci.pdf", content: saved.pdf_base64 }],
      }, { idempotencyKey: `foundation-public-contract/${submissionId}` });
      if (result.error || !result.data?.id) return json({ error: mailError }, 503);
      await db.from("foundation_public_confirmation_codes")
        .update({ delivered_at: new Date().toISOString() }).eq("invite_id", invitation.id);
    }
    return json({ ok: true });
  } catch {
    return json({ error: saveError }, 503);
  }
}
