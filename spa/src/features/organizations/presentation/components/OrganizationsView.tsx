import * as React from "react"
import {
  CheckCircle2Icon,
  ChevronLeft,
  ChevronRight,
  Search,
  XIcon,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button, Input, PageHeader } from "@/shared/ui"
import { DEFAULT_ORGANIZATIONS_PAGE_SIZE } from "../../domain/models/organization"
import {
  calculateTotalPages,
  filterOrganizationsByName,
  normalizeOrganizationsPage,
} from "../../domain/services/organization-filtering"
import {
  useOrganizationsQuery,
  useOrganizationsRealtimeSync,
} from "../hooks/use-organizations"
import { CreateOrganizationForm } from "./CreateOrganizationForm"
import { OrganizationCard } from "./OrganizationCard"
import { OrganizationsErrorState } from "./OrganizationsErrorState"

export interface OrganizationsViewProps {
  readonly page?: number
  readonly itemsPerPage?: number
  readonly onPageChange?: (nextPage: number) => void
}

function OrganizationsLoadingSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {[1, 2, 3].map((slot) => (
        <div
          key={slot}
          className="h-40 animate-pulse rounded-xl border bg-card/60 p-6"
        />
      ))}
    </div>
  )
}

export function OrganizationsView({
  page: rawPage = 1,
  itemsPerPage = DEFAULT_ORGANIZATIONS_PAGE_SIZE,
  onPageChange,
}: OrganizationsViewProps) {
  const page = normalizeOrganizationsPage(rawPage)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null)

  useOrganizationsRealtimeSync()
  const organizationsQuery = useOrganizationsQuery(page, itemsPerPage)

  const organizations = React.useMemo(
    () => organizationsQuery.data?.items ?? [],
    [organizationsQuery.data?.items]
  )
  const totalItems = organizationsQuery.data?.totalItems ?? 0

  const filteredOrganizations = React.useMemo(
    () => filterOrganizationsByName(organizations, searchQuery),
    [organizations, searchQuery]
  )

  const totalPages = calculateTotalPages(totalItems, itemsPerPage)
  const showPagination =
    totalItems > itemsPerPage && searchQuery.trim().length === 0

  const handleMemberInvited = (userDisplayName: string) => {
    setStatusMessage(m.organizations_invite_success({ user: userDisplayName }))
  }

  const handleOrganizationDeleted = () => {
    setStatusMessage(m.organizations_delete_success())
    if (organizations.length <= 1 && page > 1) {
      onPageChange?.(page - 1)
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-screen-2xl gap-4 p-4">
      <PageHeader title={m.organizations_title()} />

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2Icon className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setStatusMessage(null)}
            aria-label={m.common_close()}
          >
            <XIcon className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={m.organizations_search_aria_label()}
              placeholder={m.organizations_search_placeholder()}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="bg-background pl-9"
            />
          </div>

          {organizationsQuery.isLoading ? (
            <OrganizationsLoadingSkeleton />
          ) : organizationsQuery.isError ? (
            <OrganizationsErrorState
              onRetry={() => void organizationsQuery.refetch()}
              isRetrying={organizationsQuery.isFetching}
            />
          ) : filteredOrganizations.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredOrganizations.map((organization) => (
                  <OrganizationCard
                    key={organization.id}
                    organization={organization}
                    onMemberInvited={handleMemberInvited}
                    onOrganizationDeleted={handleOrganizationDeleted}
                  />
                ))}
              </div>

              {showPagination && (
                <div className="flex items-center justify-between pt-4">
                  <div className="text-sm text-muted-foreground">
                    {m.organizations_pagination_page_of({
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
                      <ChevronLeft className="h-4 w-4" />
                      <span>{m.organizations_pagination_previous()}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onPageChange?.(page + 1)}
                      disabled={page >= totalPages}
                    >
                      <span>{m.organizations_pagination_next()}</span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-lg border py-12 text-center text-muted-foreground">
              {searchQuery.trim() ? (
                <p>
                  {m.organizations_empty_search({
                    query: searchQuery.trim(),
                  })}
                </p>
              ) : (
                <>
                  <p>{m.organizations_empty_title()}</p>
                  <p className="mt-2 text-sm">
                    {m.organizations_empty_subtitle()}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <CreateOrganizationForm />
        </div>
      </div>
    </div>
  )
}
