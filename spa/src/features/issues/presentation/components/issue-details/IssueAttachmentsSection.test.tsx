import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { IssueAttachment } from "../../../domain/models/issue"
import { IssueAttachmentsSection } from "./IssueAttachmentsSection"

function renderSection(
  attachments: readonly IssueAttachment[],
  canEdit: boolean
): string {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  return renderToString(
    <QueryClientProvider client={queryClient}>
      <IssueAttachmentsSection
        issueId={42}
        issueIri="/core-api/issues/42"
        attachments={attachments}
        canEdit={canEdit}
      />
    </QueryClientProvider>
  )
}

describe("IssueAttachmentsSection", () => {
  it("disables download and shows scanning badge for pendingScan attachments while enabling clean downloads", () => {
    const html = renderSection(
      [
        {
          id: 1,
          iri: "/core-api/attachments/1",
          type: "application/gzip",
          path: "uuid-1",
          filename: "release.dockerbuild",
          pendingScan: true,
          uploadedAt: "2026-12-30T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          iri: "/core-api/attachments/2",
          type: "text/markdown",
          path: "uuid-2",
          filename: "README (2).md",
          pendingScan: false,
          uploadedAt: "2026-12-30T10:05:00Z" as UtcIsoString,
        },
      ],
      true
    )

    expect(html).toContain("release.dockerbuild")
    expect(html).toContain("README (2).md")
    expect(html).toContain(m.issue_attachments_scanning())
    expect(html).toContain(m.issue_attachments_size_limit_hint())
    expect(html).toMatch(
      new RegExp(
        `<button[^>]*disabled=""[^>]*aria-label="${m.issue_attachments_download_aria({ filename: "release.dockerbuild" })}"|<button[^>]*aria-label="${m.issue_attachments_download_aria({ filename: "release.dockerbuild" })}"[^>]*disabled=""`
      )
    )
    expect(html).not.toMatch(
      new RegExp(
        `<button[^>]*disabled=""[^>]*aria-label="${m.issue_attachments_download_aria({ filename: "README (2).md" })}"`
      )
    )
  })

  it("hides upload button and 20 MB size limit hint when canEdit is false", () => {
    const html = renderSection([], false)

    expect(html).not.toContain(m.issue_attachments_add())
    expect(html).not.toContain(m.issue_attachments_size_limit_hint())
  })
})
