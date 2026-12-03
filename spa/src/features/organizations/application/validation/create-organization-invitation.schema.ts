import { z } from "zod"

export const INVITATION_EXPIRY_PRESETS = [
  "never",
  "1",
  "24",
  "168",
  "720",
] as const

export const INVITATION_MAX_USES_PRESETS = [
  "unlimited",
  "1",
  "5",
  "10",
  "25",
  "100",
] as const

export const createOrganizationInvitationSchema = z.object({
  expiresInHours: z.enum(INVITATION_EXPIRY_PRESETS),
  maxUses: z.enum(INVITATION_MAX_USES_PRESETS),
})

export type CreateOrganizationInvitationFormData = z.infer<
  typeof createOrganizationInvitationSchema
>

export function toCreateOrganizationInvitationOptions(
  data: CreateOrganizationInvitationFormData
): {
  readonly expiresInHours: number | null
  readonly maxUses: number | null
} {
  return Object.freeze({
    expiresInHours:
      data.expiresInHours === "never"
        ? null
        : Number.parseInt(data.expiresInHours, 10),
    maxUses:
      data.maxUses === "unlimited" ? null : Number.parseInt(data.maxUses, 10),
  })
}
