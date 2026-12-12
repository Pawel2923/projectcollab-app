import * as React from "react"
import { m } from "@/paraglide/messages"
import { PageHeader } from "@/shared/ui"
import { ProjectSummaryTabsNav } from "./ProjectSummaryTabsNav"

export interface ProjectSummaryLayoutProps {
  readonly organizationId: number
  readonly projectId: number
  readonly children: React.ReactNode
}

export function ProjectSummaryLayout({
  organizationId,
  projectId,
  children,
}: ProjectSummaryLayoutProps) {
  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.project_overview_title()}
        description={m.project_overview_description()}
      />
      <ProjectSummaryTabsNav
        organizationId={organizationId}
        projectId={projectId}
      />
      <div>{children}</div>
    </div>
  )
}
