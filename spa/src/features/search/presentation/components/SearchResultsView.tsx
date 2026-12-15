import { Link, useCanGoBack, useRouter } from "@tanstack/react-router"
import {
  ArrowLeft,
  Building2,
  CircleDot,
  Folder,
  Loader2,
  MessageSquare,
  User,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/shared/ui"
import {
  hasSearchResults,
  normalizeSearchQuery,
  type GlobalSearchResults,
} from "../../domain/models/search-results"
import type { SearchGatewayPort } from "../../domain/ports/search-gateway.port"
import { useGlobalSearch } from "../hooks/use-global-search"
import {
  getChatSearchDestination,
  getIssueSearchDestination,
  getOrganizationSearchDestination,
  getProjectSearchDestination,
} from "../search-navigation"
import { SearchPageForm } from "./SearchPageForm"

export interface SearchResultsViewProps {
  readonly query: string
  readonly onQuerySubmit: (query: string) => void
  readonly gateway?: SearchGatewayPort
}

const RESULT_CARD_CLASS = "relative h-full transition-colors hover:bg-hover"
const RESULT_CARD_LINK_CLASS = "absolute inset-0 z-10 rounded-xl"

function SearchResultsSections({
  results,
}: {
  readonly results: GlobalSearchResults
}) {
  return (
    <div className="space-y-10">
      {results.issues.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
            <CircleDot className="size-5" aria-hidden="true" />
            {m.search_group_issues()}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.issues.map((issue) => {
              const dest = getIssueSearchDestination(issue)
              return (
                <Card key={issue.id} className={RESULT_CARD_CLASS}>
                  <Link
                    aria-label={`${issue.key} - ${issue.title}`}
                    to={dest.to}
                    params={dest.params as never}
                    className={RESULT_CARD_LINK_CLASS}
                  />
                  <CardHeader className="pointer-events-none relative">
                    <CardTitle className="flex items-start justify-between gap-2 text-base">
                      <span className="truncate">{issue.title}</span>
                      <span className="shrink-0 rounded bg-muted px-2 py-1 text-xs font-normal whitespace-nowrap text-muted-foreground">
                        {issue.key}
                      </span>
                    </CardTitle>
                    <CardDescription className="line-clamp-1">
                      {issue.projectName}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pointer-events-none relative z-0">
                    <div className="text-sm text-muted-foreground">
                      {m.search_issue_type_label({ type: issue.type })}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {results.projects.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
            <Folder className="size-5" aria-hidden="true" />
            {m.search_group_projects()}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.projects.map((project) => {
              const dest = getProjectSearchDestination(project)
              return (
                <Card key={project.id} className={RESULT_CARD_CLASS}>
                  <Link
                    aria-label={project.name}
                    to={dest.to}
                    params={dest.params as never}
                    className={RESULT_CARD_LINK_CLASS}
                  />
                  <CardHeader className="pointer-events-none relative">
                    <CardTitle className="text-base">{project.name}</CardTitle>
                    <CardDescription>
                      {project.organizationName}
                    </CardDescription>
                  </CardHeader>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {results.organizations.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
            <Building2 className="size-5" aria-hidden="true" />
            {m.search_group_organizations()}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.organizations.map((org) => {
              const dest = getOrganizationSearchDestination(org)
              return (
                <Card key={org.id} className={RESULT_CARD_CLASS}>
                  <Link
                    aria-label={org.name}
                    to={dest.to}
                    params={dest.params as never}
                    className={RESULT_CARD_LINK_CLASS}
                  />
                  <CardHeader className="pointer-events-none relative">
                    <CardTitle className="text-base">{org.name}</CardTitle>
                  </CardHeader>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {results.chats.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
            <MessageSquare className="size-5" aria-hidden="true" />
            {m.search_group_chats()}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.chats.map((chat) => {
              const dest = getChatSearchDestination(chat)
              return (
                <Card key={chat.id} className={RESULT_CARD_CLASS}>
                  <Link
                    aria-label={chat.name}
                    to={dest.to}
                    params={dest.params as never}
                    className={RESULT_CARD_LINK_CLASS}
                  />
                  <CardHeader className="pointer-events-none relative">
                    <CardTitle className="text-base">{chat.name}</CardTitle>
                    <CardDescription>{chat.organizationName}</CardDescription>
                  </CardHeader>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {results.users.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
            <User className="size-5" aria-hidden="true" />
            {m.search_group_users()}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.users.map((user) => (
              <Card key={user.id} className="h-full">
                <CardHeader>
                  <CardTitle className="text-base">{user.username}</CardTitle>
                  <CardDescription>{user.email}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function SearchResultsView({
  query,
  onQuerySubmit,
  gateway,
}: SearchResultsViewProps) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const normalizedQuery = normalizeSearchQuery(query)
  const {
    data: results,
    isPending,
    isError,
    refetch,
  } = useGlobalSearch(normalizedQuery, gateway)

  const handleBack = () => {
    if (canGoBack) {
      router.history.back()
      return
    }
    void router.navigate({ to: "/organizations" })
  }

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <Button
        type="button"
        variant="ghost"
        onClick={handleBack}
        className="mb-4"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {m.common_back()}
      </Button>

      <div className="mb-8">
        <PageHeader
          title={m.search_page_title()}
          description={
            normalizedQuery ? undefined : m.search_page_description()
          }
        />
        <div className="mt-4">
          <SearchPageForm
            initialQuery={normalizedQuery}
            onSubmitQuery={onQuerySubmit}
          />
        </div>
        {normalizedQuery ? (
          <p className="mt-4 text-muted-foreground">
            {m.search_page_results_for({ query: normalizedQuery })}
          </p>
        ) : null}
      </div>

      {normalizedQuery ? (
        <>
          {isPending ? (
            <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              <span>{m.search_page_loading()}</span>
            </div>
          ) : isError ? (
            <div className="py-12 text-center">
              <p className="mb-4 text-destructive">{m.search_page_error()}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refetch()}
              >
                {m.search_page_retry()}
              </Button>
            </div>
          ) : results && !hasSearchResults(results) ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground">{m.search_page_empty()}</p>
            </div>
          ) : results ? (
            <SearchResultsSections results={results} />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
