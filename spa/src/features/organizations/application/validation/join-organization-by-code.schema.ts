import { z } from "zod"
import { extractAndNormalizeInvitationCode } from "../../domain/services/invitation-code"

export function createJoinOrganizationByCodeSchema(messages?: {
  readonly required?: string
  readonly invalidFormat?: string
}) {
  return z.object({
    code: z
      .string()
      .refine(
        (raw) => extractAndNormalizeInvitationCode(raw).length > 0,
        messages?.required ?? "Invitation code is required"
      )
      .refine((raw) => {
        const normalized = extractAndNormalizeInvitationCode(raw)
        if (normalized.length === 0) {
          return true
        }
        return /^[A-Z0-9]{4,32}$/.test(normalized)
      }, messages?.invalidFormat ?? "Invalid invitation code"),
  })
}

export const joinOrganizationByCodeSchema = createJoinOrganizationByCodeSchema()

export type JoinOrganizationByCodeFormData = z.infer<
  typeof joinOrganizationByCodeSchema
>
