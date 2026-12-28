import * as React from "react"
import { Link } from "@tanstack/react-router"
import {
  ArrowLeft,
  Building2,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  MessageSquare,
  Settings,
  Users,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui"
import { OrganizationAvatar } from "./OrganizationAvatar"

const SIDE_NAV_STORAGE_KEY = "pc_org_sidenav_expanded"

export interface OrganizationSideNavProps {
  readonly organizationId: number
  readonly organizationName?: string
  readonly organizationImageUrl?: string | null
  readonly isLoadingName?: boolean
  readonly canManage: boolean
}

function readInitialExpanded(): boolean {
  if (typeof window === "undefined") {
    return true
  }
  try {
    const raw = window.localStorage.getItem(SIDE_NAV_STORAGE_KEY)
    if (raw === null) {
      return true
    }
    return raw !== "false"
  } catch {
    return true
  }
}

export function OrganizationSideNav({
  organizationId,
  organizationName,
  organizationImageUrl,
  isLoadingName = false,
  canManage,
}: OrganizationSideNavProps) {
  const [isExpanded, setIsExpanded] = React.useState<boolean>(() =>
    readInitialExpanded()
  )

  const handleToggleExpand = () => {
    setIsExpanded((prev) => {
      const next = !prev
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(SIDE_NAV_STORAGE_KEY, String(next))
        } catch {
          // ignore storage quota / privacy mode failures
        }
      }
      return next
    })
  }

  const orgIdParam = String(organizationId)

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
        aria-label={m.org_nav_aria_label()}
        className="sticky top-16 z-10 w-full border-b border-border bg-background/95 px-3 py-2 backdrop-blur md:top-21 lg:hidden"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <OrganizationAvatar
              name={organizationName}
              imageUrl={organizationImageUrl}
              size="small"
              decorative
            />
            {isLoadingName ? (
              <span className="h-4 w-32 animate-pulse rounded bg-muted" />
            ) : (
              <span className="truncate text-sm font-semibold">
                {organizationName}
              </span>
            )}
          </div>
          <Link
            to="/organizations"
            className="inline-flex shrink-0 items-center gap-1 text-xs leading-none font-medium text-muted-foreground transition-colors hover:text-foreground [&>span]:cap-trim"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>{m.org_nav_all_organizations()}</span>
          </Link>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Link
            to="/organizations/$organizationId/overview"
            params={{ organizationId: orgIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <Building2 className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.org_nav_overview()}</span>
          </Link>
          <Link
            to="/organizations/$organizationId/projects"
            params={{ organizationId: orgIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <FolderKanban className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.org_nav_projects()}</span>
          </Link>
          <Link
            to="/organizations/$organizationId/chats"
            params={{ organizationId: orgIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.org_nav_chats()}</span>
          </Link>
          <Link
            to="/organizations/$organizationId/members"
            params={{ organizationId: orgIdParam }}
            className={mobileNavItemBase}
            activeProps={{
              className: mobileNavItemActive,
              "aria-current": "page",
            }}
            inactiveProps={{
              className: mobileNavItemInactive,
            }}
          >
            <Users className="size-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{m.org_nav_members()}</span>
          </Link>
          {canManage && (
            <Link
              to="/organizations/$organizationId/settings"
              params={{ organizationId: orgIdParam }}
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
              <span className="whitespace-nowrap">{m.org_nav_settings()}</span>
            </Link>
          )}
        </div>
      </nav>

      {/* Desktop collapsible sidebar */}
      <TooltipProvider>
        <aside
          aria-label={m.org_nav_aria_label()}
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
              <OrganizationAvatar
                name={organizationName}
                imageUrl={organizationImageUrl}
                size="large"
                decorative={isExpanded}
              />
              {isExpanded && (
                <div className="min-w-0 flex-1">
                  {isLoadingName ? (
                    <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                  ) : (
                    <p className="truncate text-sm font-semibold">
                      {organizationName}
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
                  ? m.org_nav_collapse_sidebar()
                  : m.org_nav_expand_sidebar()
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
            {renderDesktopItem(
              "all-organizations",
              m.org_nav_all_organizations(),
              <Link
                to="/organizations"
                className={cn(
                  "mb-2 flex min-h-8 items-center gap-3 rounded-lg px-3 py-2 text-xs leading-none font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&>span]:-my-1 [&>span]:py-1 [&>span]:cap-trim",
                  !isExpanded && "justify-center px-0"
                )}
                aria-label={
                  !isExpanded ? m.org_nav_all_organizations() : undefined
                }
              >
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">
                    {m.org_nav_all_organizations()}
                  </span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "overview",
              m.org_nav_overview(),
              <Link
                to="/organizations/$organizationId/overview"
                params={{ organizationId: orgIdParam }}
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
                aria-label={!isExpanded ? m.org_nav_overview() : undefined}
              >
                <Building2 className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">{m.org_nav_overview()}</span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "projects",
              m.org_nav_projects(),
              <Link
                to="/organizations/$organizationId/projects"
                params={{ organizationId: orgIdParam }}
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
                aria-label={!isExpanded ? m.org_nav_projects() : undefined}
              >
                <FolderKanban className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">{m.org_nav_projects()}</span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "chats",
              m.org_nav_chats(),
              <Link
                to="/organizations/$organizationId/chats"
                params={{ organizationId: orgIdParam }}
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
                aria-label={!isExpanded ? m.org_nav_chats() : undefined}
              >
                <MessageSquare className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">{m.org_nav_chats()}</span>
                )}
              </Link>
            )}

            {renderDesktopItem(
              "members",
              m.org_nav_members(),
              <Link
                to="/organizations/$organizationId/members"
                params={{ organizationId: orgIdParam }}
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
                aria-label={!isExpanded ? m.org_nav_members() : undefined}
              >
                <Users className="size-4 shrink-0" aria-hidden="true" />
                {isExpanded && (
                  <span className="truncate">{m.org_nav_members()}</span>
                )}
              </Link>
            )}

            {canManage &&
              renderDesktopItem(
                "settings",
                m.org_nav_settings(),
                <Link
                  to="/organizations/$organizationId/settings"
                  params={{ organizationId: orgIdParam }}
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
                  aria-label={!isExpanded ? m.org_nav_settings() : undefined}
                >
                  <Settings className="size-4 shrink-0" aria-hidden="true" />
                  {isExpanded && (
                    <span className="truncate">{m.org_nav_settings()}</span>
                  )}
                </Link>
              )}
          </div>
        </aside>
      </TooltipProvider>
    </>
  )
}
