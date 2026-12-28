import { z } from "zod"
import { m } from "@/paraglide/messages"

export const createGroupChatSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => m.chat_create_group_name_required() })
    .max(255, { error: () => m.chat_create_group_name_too_long() }),
  memberEmails: z
    .array(z.string().email())
    .min(1, { error: () => m.chat_create_group_members_required() }),
})

export type CreateGroupChatFormData = z.infer<typeof createGroupChatSchema>
