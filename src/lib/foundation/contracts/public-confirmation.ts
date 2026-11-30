import { z } from "zod";
import { formSchema } from "./model";
import { detailsSchema } from "./details";

export const publicConfirmationSchema = formSchema.omit({ token: true }).extend({
  groupId: z.string().regex(/^G[1-9]$/),
  address: detailsSchema.shape.address,
});

export const publicCodeRequestSchema = publicConfirmationSchema.pick({
  participantFirstName: true,
  participantLastName: true,
  email: true,
  groupId: true,
});

export function normalizeParticipantName(name: string) {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("pl-PL");
}
