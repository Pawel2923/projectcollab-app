import { describe, expect, it } from "vitest"
import type { Chat } from "../models/chat"
import { findGeneralChat } from "./chat-selection"

function makeChat(overrides: Partial<Chat>): Chat {
  return {
    id: 1,
    iri: "/core-api/chats/1",
    name: "General",
    type: "general",
    organizationIri: "/core-api/organizations/10",
    chatMembers: [],
    ...overrides,
  }
}

describe("findGeneralChat", () => {
  it("returns the general chat when present among other chat types", () => {
    const directChat = makeChat({ id: 1, name: "DM", type: "direct" })
    const generalChat = makeChat({ id: 2, name: "General", type: "general" })
    const groupChat = makeChat({ id: 3, name: "Release", type: "group" })

    expect(findGeneralChat([directChat, generalChat, groupChat])).toBe(
      generalChat
    )
  })

  it("returns null when no general chat exists", () => {
    const directChat = makeChat({ id: 1, name: "DM", type: "direct" })
    const groupChat = makeChat({ id: 2, name: "Release", type: "group" })

    expect(findGeneralChat([directChat, groupChat])).toBeNull()
    expect(findGeneralChat([])).toBeNull()
  })
})
