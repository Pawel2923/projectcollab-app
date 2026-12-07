import { Link } from "@tanstack/react-router"
import { Users } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import type { Project } from "../../domain/models/project"

export interface ProjectCardProps {
  readonly organizationId: number
  readonly project: Project
}

function formatMemberCount(count: number): string {
  if (count === 1) {
    return m.projects_member_count_one()
  }
  return m.projects_member_count_other({ count: String(count) })
}

export function ProjectCard({ organizationId, project }: ProjectCardProps) {
  return (
    <Card className="relative transition-colors hover:bg-hover">
      <Link
        aria-label={m.projects_card_open_aria_label({ name: project.name })}
        className="absolute inset-0 z-10 rounded-xl"
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={{
          organizationId: String(organizationId),
          projectId: String(project.id),
        }}
      />
      <CardHeader className="pointer-events-none relative">
        <CardTitle className="text-xl">{project.name}</CardTitle>
        <CardDescription>{m.projects_card_subtitle()}</CardDescription>
      </CardHeader>
      <CardContent className="pointer-events-none relative z-0 space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>{formatMemberCount(project.memberCount)}</span>
        </div>
      </CardContent>
    </Card>
  )
}
