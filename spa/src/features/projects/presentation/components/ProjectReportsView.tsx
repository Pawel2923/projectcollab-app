import * as React from "react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
} from "@/features/organizations"
import { m } from "@/paraglide/messages"
import type { ProjectReport } from "../../domain/models/report"
import { canManageProjectReports } from "../../domain/services/project-permissions"
import { useProjectMembersQuery } from "../hooks/use-projects"
import {
  useDownloadProjectReportMutation,
  useProjectReportsQuery,
} from "../hooks/use-project-reports"
import { DeleteReportDialog } from "./DeleteReportDialog"
import { GenerateReportForm } from "./GenerateReportForm"
import { ProjectReportsTable } from "./ProjectReportsTable"

export interface ProjectReportsViewProps {
  readonly organizationId?: number
  readonly projectId: number
}

function triggerBrowserBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(objectUrl)
}

export function ProjectReportsView({
  organizationId,
  projectId,
}: ProjectReportsViewProps) {
  const userContext = useUserContext()
  const currentUser = userContext?.user
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(
    organizationId ?? 0,
    organizationId !== undefined && organizationId > 0
  )
  const canManageReports = canManageProjectReports({
    projectMembers: projectMembersQuery.data ?? [],
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: canManageOrganization(
      organizationMembersQuery.data ?? [],
      currentUser
    ),
  })

  const [reportToDelete, setReportToDelete] =
    React.useState<ProjectReport | null>(null)
  const [downloadingReportId, setDownloadingReportId] = React.useState<
    number | null
  >(null)
  const [downloadErrorMessage, setDownloadErrorMessage] = React.useState<
    string | null
  >(null)

  const reportsQuery = useProjectReportsQuery(projectId)
  const downloadMutation = useDownloadProjectReportMutation()

  const handleDownload = async (report: ProjectReport) => {
    setDownloadErrorMessage(null)
    setDownloadingReportId(report.id)
    try {
      const result = await downloadMutation.mutateAsync(report.id)
      if (!result.ok) {
        setDownloadErrorMessage(
          result.error.kind === "forbidden"
            ? m.project_reports_download_forbidden()
            : m.project_reports_download_error()
        )
        return
      }
      triggerBrowserBlobDownload(result.value, report.name)
    } catch {
      setDownloadErrorMessage(m.project_reports_download_error())
    } finally {
      setDownloadingReportId(null)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-12">
      {canManageReports && (
        <div className="md:col-span-4">
          <GenerateReportForm projectId={projectId} />
        </div>
      )}

      <div className={canManageReports ? "md:col-span-8" : "md:col-span-12"}>
        <ProjectReportsTable
          reports={reportsQuery.data ?? []}
          isLoading={reportsQuery.isLoading}
          isError={reportsQuery.isError}
          canManageReports={canManageReports}
          downloadingReportId={downloadingReportId}
          downloadErrorMessage={downloadErrorMessage}
          onRetry={() => void reportsQuery.refetch()}
          onDownload={(report) => void handleDownload(report)}
          onDeleteRequest={(report) => setReportToDelete(report)}
        />
      </div>

      <DeleteReportDialog
        projectId={projectId}
        report={reportToDelete}
        onOpenChange={(open) => {
          if (!open) {
            setReportToDelete(null)
          }
        }}
      />
    </div>
  )
}
