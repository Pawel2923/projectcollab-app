import { describe, expect, it } from "vitest"
import {
  createChatMemberAlreadyExistsError,
  createChatNameConflictError,
  isChatError,
} from "./chat-error"

describe("chat-error factories", () => {
  it("creates frozen chat_name_conflict and member_already_in_chat errors recognized by isChatError", () => {
    const conflict = createChatNameConflictError("Duplicate name")
    const alreadyMember = createChatMemberAlreadyExistsError("Already joined")

    expect(Object.isFrozen(conflict)).toBe(true)
    expect(conflict).toEqual({
      kind: "chat_name_conflict",
      message: "Duplicate name",
    })
    expect(isChatError(conflict)).toBe(true)

    expect(Object.isFrozen(alreadyMember)).toBe(true)
    expect(alreadyMember).toEqual({
      kind: "member_already_in_chat",
      message: "Already joined",
    })
    expect(isChatError(alreadyMember)).toBe(true)
  })
})
