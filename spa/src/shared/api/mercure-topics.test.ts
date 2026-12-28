import { describe, expect, it } from "vitest"
import {
  buildUserCalendarSyncTopic,
  buildUserChatMessagesTopic,
  buildUserChatsTopic,
  buildUserIssueCommentsTopic,
  buildUserOrganizationMembersTopic,
  buildUserOrganizationProjectsTopic,
  buildUserOrganizationsTopic,
  buildUserProjectIssuesTopic,
  buildUserProjectMembersTopic,
  buildUserProjectSprintsTopic,
  buildUserProjectTopic,
} from "./mercure-topics"

describe("mercure-topics", () => {
  it("builds user-scoped organization, project, issue, sprint, comment, chat, and calendar topics", () => {
    expect(buildUserOrganizationsTopic(42)).toBe("/users/42/organizations")
    expect(buildUserOrganizationMembersTopic(42, 7)).toBe(
      "/users/42/organizations/7/members"
    )
    expect(buildUserOrganizationProjectsTopic(42, 7)).toBe(
      "/users/42/organizations/7/projects"
    )
    expect(buildUserProjectTopic(42, 11)).toBe("/users/42/projects/11")
    expect(buildUserProjectMembersTopic(42, 11)).toBe(
      "/users/42/projects/11/members"
    )
    expect(buildUserProjectIssuesTopic(42, 11)).toBe(
      "/users/42/projects/11/issues"
    )
    expect(buildUserProjectSprintsTopic(42, 11)).toBe(
      "/users/42/projects/11/sprints"
    )
    expect(buildUserIssueCommentsTopic(42, 11, 99)).toBe(
      "/users/42/projects/11/issues/99/comments"
    )
    expect(buildUserChatsTopic(42)).toBe("/users/42/chats")
    expect(buildUserChatMessagesTopic(42, 5)).toBe("/users/42/chats/5")
    expect(buildUserCalendarSyncTopic(42)).toBe("/users/42/calendar-sync")
  })
})
