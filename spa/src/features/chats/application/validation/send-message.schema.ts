import { z } from "zod"
import { m } from "@/paraglide/messages"

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, { error: () => m.chat_message_required() }),
})

export type SendMessageFormData = z.infer<typeof sendMessageSchema>
