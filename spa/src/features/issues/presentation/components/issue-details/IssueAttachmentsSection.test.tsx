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
    expect(html).toContain(
      `<p class="text-left text-xs text-muted-foreground">${m.issue_attachments_size_limit_hint()}</p>`
    )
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

  it("renders file-type-specific icons for known attachment types and generic icon for unknown files", () => {
    const html = renderSection(
      [
        {
          id: 10,
          iri: "/core-api/attachments/10",
          type: "image/png",
          path: "uuid-10",
          filename: "screenshot (2).png",
          pendingScan: false,
          uploadedAt: "2026-12-30T10:00:00Z" as UtcIsoString,
        },
        {
          id: 11,
          iri: "/core-api/attachments/11",
          type: "application/gzip",
          path: "uuid-11",
          filename: "release.dockerbuild",
          pendingScan: false,
          uploadedAt: "2026-12-30T10:01:00Z" as UtcIsoString,
        },
        {
          id: 12,
          iri: "/core-api/attachments/12",
          type: "text/plain",
          path: "uuid-12",
          filename: "README.md",
          pendingScan: false,
          uploadedAt: "2026-12-30T10:02:00Z" as UtcIsoString,
        },
        {
          id: 13,
          iri: "/core-api/attachments/13",
          type: "application/json",
          path: "uuid-13",
          filename: "config.json",
          pendingScan: false,
          uploadedAt: "2026-12-30T10:03:00Z" as UtcIsoString,
        },
        {
          id: 14,
          iri: "/core-api/attachments/14",
          type: "application/octet-stream",
          path: "uuid-14",
          filename: "artifact.xyz",
          pendingScan: false,
          uploadedAt: "2026-12-30T10:04:00Z" as UtcIsoString,
        },
      ],
      false
    )

    expect(html).toContain('data-file-category="image"')
    expect(html).toContain("lucide-file-image")
    expect(html).toContain('data-file-category="archive"')
    expect(html).toContain("lucide-file-archive")
    expect(html).toContain('data-file-category="document"')
    expect(html).toContain("lucide-file-text")
    expect(html).toContain('data-file-category="json"')
    expect(html).toContain("lucide-file-braces")
    expect(html).toContain('data-file-category="generic"')
    expect(html).toMatch(/class="[^"]*lucide-file(?:\s|")/)
  })
})
