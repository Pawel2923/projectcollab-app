import { z } from "zod"
import { m } from "@/paraglide/messages"

export const editMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, { error: () => m.chat_message_required() }),
})

export type EditMessageFormData = z.infer<typeof editMessageSchema>
