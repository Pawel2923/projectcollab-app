import * as React from "react"
import { Link } from "@tanstack/react-router"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Kanban,
  LayoutDashboard,
  ListTodo,
  RefreshCcw,
  Settings,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  AppAvatar,
  Button,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui"
import { generateProjectAcronym } from "../../domain/services/project-filtering"

const PROJECT_SIDE_NAV_STORAGE_KEY = "pc_project_sidenav_expanded"

export interface ProjectSideNavProps {
  readonly organizationId: number
  readonly projectId: number
  readonly projectName?: string
  readonly isLoadingName?: boolean
  readonly canManage: boolean
  readonly renderPrimaryAction?: (options: {
    readonly compact: boolean
  }) => React.ReactNode
}

function readInitialExpanded(): boolean {
  if (typeof window === "undefined") {
    return true
  }
  try {
    const raw = window.localStorage.getItem(PROJECT_SIDE_NAV_STORAGE_KEY)
    if (raw === null) {
      return true
    }
    return raw !== "false"
  } catch {
    return true
  }
}

export function ProjectSideNav({
  organizationId,
  projectId,
  projectName,
  isLoadingName = false,
  canManage,
  renderPrimaryAction,
}: ProjectSideNavProps) {
  const [isExpanded, setIsExpanded] = React.useState<boolean>(() =>
    readInitialExpanded()
  )

  const handleToggleExpand = () => {
    setIsExpanded((prev) => {
      const next = !prev
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            PROJECT_SIDE_NAV_STORAGE_KEY,
            String(next)
          )
        } catch {
          // ignore storage quota / privacy mode failures
        }
      }
      return next
    })
  }

  const orgIdParam = String(organizationId)
  const projectIdParam = String(projectId)
  const acronym = projectName ? generateProjectAcronym(projectName) : ""

  const spaNavItemBase =
    "flex min-h-9 items-center gap-3 rounded-lg border-l-[3px] px-3 py-2 text-sm leading-none font-medium transition-colors hover:bg-muted [&>span:not([data-slot])]:-my-1 [&>span:not([data-slot])]:py-1 [&>span:not([data-slot])]:cap-trim"
  const spaNavItemInactive =
    "border-transparent text-muted-foreground hover:text-foreground"
  const spaNavItemActive = "border-primary bg-background text-foreground"

  const mobileNavItemBase =
    "flex min-h-8 shrink-0 items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-sm leading-none font-medium transition-colors hover:bg-muted [&>span:not([data-slot])]:cap-trim"
  const mobileNavItemInactive =
    "border-border text-muted-foreground hover:text-foreground"
  const mobileNavItemActive = "border-primary text-foreground"

  const renderDesktopItem = (
    key: string,
    label: string,
    element: React.ReactElement
  ) => {
    if (isExpanded) {
      return <React.Fragment key={key}>{element}</React.Fragment>
    }

    return (
      <Tooltip key={key}>
        <TooltipTrigger render={element} />
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <>
      {/* Mobile sticky horizontal navigation */}
      <nav
        aria-label={m.project_nav_aria_label()}
        className="sticky top-16 z-10 w-full border-b border-border bg-background/95 px-3 py-2 backdrop-blur md:top-21 lg:hidden"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <AppAvatar
              initials={acronym}
              size="small"
              isCircle={false}
              ariaHidden
            />
            {isLoadingName ? (
              <span className="h-4 w-32 animate-pulse rounded bg-muted" />
            ) : (
              <span className="truncate text-sm font-semibold">
                {projectName}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {renderPrimaryAction?.({ compact: true })}
            <Link
              to="/organizations/$organizationId/projects"
              params={{ organizationId: orgIdParam }}
              className="inline-flex shrink-0 items-center gap-1 text-xs leading-none font-medium text-muted-foreground transition-colors hover:text-foreground [&>span]:cap-trim"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>{m.project_nav_all_projects()}</span>
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Link
            to="/organizations/$organizationId/projects/$projectId/summary"
            params={{ organizationId: orgIdParam, projectId: projectIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <LayoutDashboard className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.project_nav_summary()}</span>
          </Link>
          <Link
            to="/organizations/$organizationId/projects/$projectId/table"
            params={{ organizationId: orgIdParam, projectId: projectIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <Kanban className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.project_nav_kanban()}</span>
          </Link>
          <Link
            to="/organizations/$organizationId/projects/$projectId/list"
            params={{ organizationId: orgIdParam, projectId: projectIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <ListTodo className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">
              {m.project_nav_issues_list()}
            </span>
          </Link>
          <Link
            to="/organizations/$organizationId/projects/$projectId/sprints"
            params={{ organizationId: orgIdParam, projectId: projectIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <RefreshCcw className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.project_nav_sprints()}</span>
          </Link>
          {canManage && (
            <Link
              to="/organizations/$organizationId/projects/$projectId/settings"
              params={{
                organizationId: orgIdParam,
                projectId: projectIdParam,
              }}
              className={mobileNavItemBase}
              activeProps={{
                className: mobileNavItemActive,
                "aria-current": "page",
              }}
              inactiveProps={{
                className: mobileNavItemInactive,
              }}
            >
              <Settings className="size-4" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {m.project_nav_settings()}
              </span>
            </Link>
          )}
        </div>
      </nav>

      {/* Desktop collapsible sidebar */}
      <TooltipProvider>
        <aside
          aria-label={m.project_nav_aria_label()}
          data-expanded={isExpanded ? "true" : "false"}
          className={cn(
            "sticky top-21 hidden h-[calc(100vh-5.25rem)] shrink-0 flex-col border-r border-border bg-background transition-[width] duration-200 lg:flex",
            isExpanded ? "w-64" : "w-16"
          )}
        >
          <div
            className={cn(
              "flex items-center gap-2 border-b border-border p-3",
              !isExpanded && "flex-col justify-center"
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <AppAvatar
                initials={acronym}
                isCircle={false}
                size="large"
                ariaHidden
              />
              {isExpanded && (
                <div className="min-w-0 flex-1">
                  {isLoadingName ? (
                    <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                  ) : (
                    <p className="truncate text-sm font-semibold">
                      {projectName}
                    </p>
                  )}
                </div>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleToggleExpand}
              aria-label={
                isExpanded
                  ? m.project_nav_collapse_sidebar()
                  : m.project_nav_expand_sidebar()
              }
            >
              {isExpanded ? (
                <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
              )}
            </Button>
          </div>

          <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
            {renderPrimaryAction && (
              <div className={cn("mb-2", !isExpanded && "flex justify-center")}>
                {renderPrimaryAction({ compact: !isExpanded })}
              </div>
            )}

            {renderDesktopItem(
              "all-projects",
              m.project_nav_all_projects(),
              <Link
                to="/organizations/$organizationId/projects"
                params={{ organizationId: orgIdParam }}
                className={cn(
                  "mb-2 flex min-h-8 items-center gap-3 rounded-lg px-3 py-2 text-xs leading-none font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&>span]:-my-1 [&>span]:py-1 [&>span]:cap-trim",
                  !isExpanded && "justify-center px-0"
                )}
                aria-label={
                  !isExpanded ? m.project_nav_all_projects() : undefined
                }
              >
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">
                    {m.project_nav_all_projects()}
                  </span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "summary",
              m.project_nav_summary(),
              <Link
                to="/organizations/$organizationId/projects/$projectId/summary"
                params={{
                  organizationId: orgIdParam,
                  projectId: projectIdParam,
                }}
                className={cn(
                  spaNavItemBase,
                  !isExpanded && "justify-center px-0"
                )}
                activeProps={{
                  className: spaNavItemActive,
                  "aria-current": "page",
                }}
                inactiveProps={{
                  className: spaNavItemInactive,
                }}
                aria-label={!isExpanded ? m.project_nav_summary() : undefined}
              >
                <LayoutDashboard
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
                {isExpanded && (
                  <span className="truncate">{m.project_nav_summary()}</span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "kanban",
              m.project_nav_kanban(),
              <Link
                to="/organizations/$organizationId/projects/$projectId/table"
                params={{
                  organizationId: orgIdParam,
                  projectId: projectIdParam,
                }}
                className={cn(
                  spaNavItemBase,
                  !isExpanded && "justify-center px-0"
                )}
                activeProps={{
                  className: spaNavItemActive,
                  "aria-current": "page",
                }}
                inactiveProps={{
                  className: spaNavItemInactive,
                }}
                aria-label={!isExpanded ? m.project_nav_kanban() : undefined}
              >
                <Kanban className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">{m.project_nav_kanban()}</span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "issues-list",
              m.project_nav_issues_list(),
              <Link
                to="/organizations/$organizationId/projects/$projectId/list"
                params={{
                  organizationId: orgIdParam,
                  projectId: projectIdParam,
                }}
                className={cn(
                  spaNavItemBase,
                  !isExpanded && "justify-center px-0"
                )}
                activeProps={{
                  className: spaNavItemActive,
                  "aria-current": "page",
                }}
                inactiveProps={{
                  className: spaNavItemInactive,
                }}
                aria-label={
                  !isExpanded ? m.project_nav_issues_list() : undefined
                }
              >
                <ListTodo className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">
                    {m.project_nav_issues_list()}
                  </span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "sprints",
              m.project_nav_sprints(),
              <Link
                to="/organizations/$organizationId/projects/$projectId/sprints"
                params={{
                  organizationId: orgIdParam,
                  projectId: projectIdParam,
                }}
                className={cn(
                  spaNavItemBase,
                  !isExpanded && "justify-center px-0"
                )}
                activeProps={{
                  className: spaNavItemActive,
                  "aria-current": "page",
                }}
                inactiveProps={{
                  className: spaNavItemInactive,
                }}
                aria-label={!isExpanded ? m.project_nav_sprints() : undefined}
              >
                <RefreshCcw className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">{m.project_nav_sprints()}</span>
                )}
              </Link>
            )}

            {canManage &&
              renderDesktopItem(
                "settings",
                m.project_nav_settings(),
                <Link
                  to="/organizations/$organizationId/projects/$projectId/settings"
                  params={{
                    organizationId: orgIdParam,
                    projectId: projectIdParam,
                  }}
                  className={cn(
                    spaNavItemBase,
                    !isExpanded && "justify-center px-0"
                  )}
                  activeProps={{
                    className: spaNavItemActive,
                    "aria-current": "page",
                  }}
                  inactiveProps={{
                    className: spaNavItemInactive,
                  }}
                  aria-label={
                    !isExpanded ? m.project_nav_settings() : undefined
                  }
                >
                  <Settings className="size-4 shrink-0" aria-hidden="true" />
                  {isExpanded && (
                    <span className="truncate">{m.project_nav_settings()}</span>
                  )}
                </Link>
              )}
          </div>
        </aside>
      </TooltipProvider>
    </>
  )
}
