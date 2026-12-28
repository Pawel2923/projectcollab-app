import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { UserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { projectKeys } from "../../application/project-keys"
import type {
  ProjectMember,
  ProjectRoleValue,
} from "../../domain/models/project"
import type { ProjectReport } from "../../domain/models/report"
import { ProjectReportsTable } from "./ProjectReportsTable"
import { ProjectReportsView } from "./ProjectReportsView"

function createSeededQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  })
}

function createMember(role: ProjectRoleValue): ProjectMember {
  return {
    id: 1,
    projectId: 11,
    member: { id: 42, email: "member@example.com", username: "Member" },
    role,
    isBlocked: false,
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  }
}

function renderView(queryClient: QueryClient) {
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <UserContext.Provider
        value={{
          user: {
            id: 42,
            email: "member@example.com",
            username: "Member",
            roles: ["ROLE_USER"],
          },
          setUser: () => {},
          isLoading: false,
          isLoggingOut: false,
          logout: async () => undefined,
        }}
      >
        <ProjectReportsView organizationId={1} projectId={11} />
      </UserContext.Provider>
    </QueryClientProvider>
  )
}

const sampleReports: readonly ProjectReport[] = [
  {
    id: 1,
    name: "activity_11_20261212.pdf",
    type: "activity",
    format: "pdf",
    locale: "en",
    createdAt: "2026-12-12T10:00:00Z" as UtcIsoString,
    fileUrl: "activity_11_20261212.pdf",
  },
  {
    id: 2,
    name: "time_11_20261211.xlsx",
    type: "time",
    format: "xlsx",
    locale: "pl",
    createdAt: "2026-12-11T08:30:00Z" as UtcIsoString,
    fileUrl: "time_11_20261211.xlsx",
  },
]

describe("ProjectReportsView", () => {
  it("renders report configuration form and seeded report history table with format and locale badges for SCRUM_MASTER", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.reports(11), sampleReports)
    queryClient.setQueryData(projectKeys.members(11), [
      createMember("SCRUM_MASTER"),
    ])

    const html = renderView(queryClient)

    expect(html).toContain(m.project_reports_config_title())
    expect(html).toContain(m.project_reports_field_type())
    expect(html).toContain(m.project_reports_field_date_range())
    expect(html).toContain(m.project_reports_field_format())
    expect(html).toContain(m.project_reports_field_locale())
    expect(html).toContain(m.project_reports_generate_submit())

    expect(html).toContain(m.project_reports_history_title())
    expect(html).toContain("activity_11_20261212.pdf")
    expect(html).toContain("time_11_20261211.xlsx")
    expect(html).toContain(m.project_reports_type_short_activity())
    expect(html).toContain(m.project_reports_type_short_time())
    expect(html).toContain("pdf")
    expect(html).toContain("xlsx")
    expect(html).toContain("en")
    expect(html).toContain("pl")
    expect(html).toContain(
      m.project_reports_download_aria({ name: "activity_11_20261212.pdf" })
    )
    expect(html).toContain(
      m.project_reports_delete_aria({ name: "activity_11_20261212.pdf" })
    )
  })

  it("hides report generator form and delete actions for VIEWER members while keeping download available", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.reports(11), sampleReports)
    queryClient.setQueryData(projectKeys.members(11), [createMember("VIEWER")])

    const html = renderView(queryClient)

    expect(html).not.toContain(m.project_reports_config_title())
    expect(html).not.toContain(m.project_reports_generate_submit())
    expect(html).toContain(m.project_reports_history_title())
    expect(html).toContain(
      m.project_reports_download_aria({ name: "activity_11_20261212.pdf" })
    )
    expect(html).not.toContain(
      m.project_reports_delete_aria({ name: "activity_11_20261212.pdf" })
    )
  })

  it("renders empty state when project has no reports", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.reports(11), [])
    queryClient.setQueryData(projectKeys.members(11), [
      createMember("SCRUM_MASTER"),
    ])

    const html = renderView(queryClient)

    expect(html).toContain(m.project_reports_empty())
  })

  it("renders loading skeleton, error state, and download error banner in ProjectReportsTable", () => {
    const loadingHtml = renderToString(
      <ProjectReportsTable
        reports={[]}
        isLoading={true}
        isError={false}
        downloadingReportId={null}
        downloadErrorMessage={null}
        onRetry={() => {}}
        onDownload={() => {}}
        onDeleteRequest={() => {}}
      />
    )
    expect(loadingHtml).toContain('aria-busy="true"')

    const errorHtml = renderToString(
      <ProjectReportsTable
        reports={[]}
        isLoading={false}
        isError={true}
        downloadingReportId={null}
        downloadErrorMessage={null}
        onRetry={() => {}}
        onDownload={() => {}}
        onDeleteRequest={() => {}}
      />
    )
    expect(errorHtml).toContain(m.project_reports_load_error_title())
    expect(errorHtml).toContain(m.project_reports_load_retry())

    const downloadErrorHtml = renderToString(
      <ProjectReportsTable
        reports={sampleReports}
        isLoading={false}
        isError={false}
        downloadingReportId={null}
        downloadErrorMessage={m.project_reports_download_forbidden()}
        onRetry={() => {}}
        onDownload={() => {}}
        onDeleteRequest={() => {}}
      />
    )
    expect(downloadErrorHtml).toContain(m.project_reports_download_forbidden())
  })
})
