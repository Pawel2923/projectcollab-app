import { describe, expect, it, vi } from "vitest"
import { ok } from "@/shared/result"
import {
  EMPTY_CHAT_MENTION_RESOURCES,
  type ChatMentionResources,
} from "../../domain/models/chat-mention"
import type { ChatMentionCatalogPort } from "../../domain/ports/chat-mention-catalog.port"
import { GetChatMentionResourcesUseCase } from "./get-chat-mention-resources.use-case"

describe("GetChatMentionResourcesUseCase", () => {
  it("returns empty resources without calling the gateway when organizationId is invalid", async () => {
    const port: ChatMentionCatalogPort = {
      fetchMentionResources: vi.fn(),
    }
    const useCase = new GetChatMentionResourcesUseCase(port)

    const result = await useCase.execute({ organizationId: 0 })

    expect(result).toEqual(ok(EMPTY_CHAT_MENTION_RESOURCES))
    expect(port.fetchMentionResources).not.toHaveBeenCalled()
  })

  it("delegates valid organizationId and linkedProjectId to the mention catalog port", async () => {
    const resources: ChatMentionResources = {
      projects: [{ kind: "project", id: 10, organizationId: 5, name: "Core" }],
      issues: [],
      sprints: [],
    }
    const port: ChatMentionCatalogPort = {
      fetchMentionResources: vi.fn().mockResolvedValue(ok(resources)),
    }
    const useCase = new GetChatMentionResourcesUseCase(port)

    const result = await useCase.execute({
      organizationId: 5,
      linkedProjectId: 10,
    })

    expect(result).toEqual(ok(resources))
    expect(port.fetchMentionResources).toHaveBeenCalledWith({
      organizationId: 5,
      linkedProjectId: 10,
    })
  })
})
