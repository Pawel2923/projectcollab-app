import { describe, expect, it } from "vitest"
import { sendMessageSchema } from "./send-message.schema"

describe("sendMessageSchema", () => {
  it("accepts non-empty content and trims surrounding whitespace while preserving internal newlines", () => {
    const parsed = sendMessageSchema.safeParse({
      content: "  Line 1\nLine 2  ",
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.content).toBe("Line 1\nLine 2")
    }
  })

  it("rejects empty or whitespace-only content", () => {
    expect(sendMessageSchema.safeParse({ content: "" }).success).toBe(false)
    expect(sendMessageSchema.safeParse({ content: "   \n\t  " }).success).toBe(
      false
    )
  })
})
