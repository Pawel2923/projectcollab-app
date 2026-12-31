import * as React from "react"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
  useOrganizationQuery,
} from "@/features/organizations"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import { Button, Input, PageHeader, StaticCard } from "@/shared/ui"
import { DEFAULT_PROJECTS_PAGE_SIZE } from "../../domain/models/project"
import {
  calculateProjectsTotalPages,
  filterProjectsByName,
  normalizeProjectsPage,
} from "../../domain/services/project-filtering"
import {
  useOrganizationProjectsQuery,
  useOrganizationProjectsRealtimeSync,
} from "../hooks/use-projects"
import { CreateProjectForm } from "./CreateProjectForm"
import { ProjectCard } from "./ProjectCard"
import { ProjectsErrorState } from "./ProjectsErrorState"

export interface OrganizationProjectsViewProps {
  readonly organizationId: number
  readonly page?: number
  readonly itemsPerPage?: number
  readonly onPageChange?: (nextPage: number) => void
}

function ProjectsLoadingSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {[1, 2, 3].map((slot) => (
        <div
          key={slot}
          className="h-36 animate-pulse rounded-xl border bg-card/60 p-6"
        />
      ))}
    </div>
  )
}

export function OrganizationProjectsView({
  organizationId,
  page: rawPage = 1,
  itemsPerPage = DEFAULT_PROJECTS_PAGE_SIZE,
  onPageChange,
}: OrganizationProjectsViewProps) {
  const page = normalizeProjectsPage(rawPage)
  const [searchQuery, setSearchQuery] = React.useState("")
  const userContext = useUserContext()
  const currentUser = userContext?.user

  useOrganizationProjectsRealtimeSync(organizationId)
  const organizationQuery = useOrganizationQuery(organizationId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)
  const projectsQuery = useOrganizationProjectsQuery(
    organizationId,
    page,
    itemsPerPage
  )
  const organizationMembers = organizationMembersQuery.data ?? []
  const canCreateProject = canManageOrganization(
    organizationMembers,
    currentUser
  )

  const projects = React.useMemo(
    () => projectsQuery.data?.items ?? [],
    [projectsQuery.data?.items]
  )
  const totalItems = projectsQuery.data?.totalItems ?? 0

  const filteredProjects = React.useMemo(
    () => filterProjectsByName(projects, searchQuery),
    [projects, searchQuery]
  )

  const totalPages = calculateProjectsTotalPages(totalItems, itemsPerPage)
  const showPagination =
    totalItems > itemsPerPage && searchQuery.trim().length === 0

  const description = organizationQuery.data?.name
    ? m.projects_page_description({ organization: organizationQuery.data.name })
    : m.projects_page_description_fallback()

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader title={m.projects_page_title()} description={description} />

      <div
        className={cn(
          "grid gap-6",
          canCreateProject && "lg:grid-cols-[1fr_400px]"
        )}
      >
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              autoComplete="off"
              aria-label={m.projects_search_aria_label()}
              placeholder={m.projects_search_placeholder()}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="bg-background pl-9"
            />
          </div>

          {projectsQuery.isLoading ? (
            <ProjectsLoadingSkeleton />
          ) : projectsQuery.isError ? (
            <ProjectsErrorState
              onRetry={() => void projectsQuery.refetch()}
              isRetrying={projectsQuery.isFetching}
            />
          ) : filteredProjects.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    organizationId={organizationId}
                    project={project}
                    organizationMembers={organizationMembers}
                    isLoadingOrganizationMembers={
                      organizationMembersQuery.isLoading
                    }
                    organizationMembersError={organizationMembersQuery.isError}
                    onRetryOrganizationMembers={() =>
                      void organizationMembersQuery.refetch()
                    }
                  />
                ))}
              </div>

              {showPagination && (
                <div className="flex items-center justify-between pt-4">
                  <div className="text-sm text-muted-foreground">
                    {m.projects_pagination_page_of({
                      page: String(page),
                      totalPages: String(totalPages),
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onPageChange?.(page - 1)}
                      disabled={page <= 1}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>{m.projects_pagination_previous()}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onPageChange?.(page + 1)}
                      disabled={page >= totalPages}
                    >
                      <span>{m.projects_pagination_next()}</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <StaticCard className="py-12 text-center text-muted-foreground">
              {searchQuery.trim() ? (
                <p>
                  {m.projects_empty_search({
                    query: searchQuery.trim(),
                  })}
                </p>
              ) : (
                <>
                  <p>{m.projects_empty_title()}</p>
                  {canCreateProject && (
                    <p className="mt-2 text-sm">
                      {m.projects_empty_subtitle()}
                    </p>
                  )}
                </>
              )}
            </StaticCard>
          )}
        </div>

        {canCreateProject && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <CreateProjectForm organizationId={organizationId} />
          </div>
        )}
      </div>
    </div>
  )
}
