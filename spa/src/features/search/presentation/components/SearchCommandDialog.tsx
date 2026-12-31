import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  Building2,
  CircleDot,
  Folder,
  Loader2,
  MessageSquare,
  Search,
  User,
  X,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  AUTOFILL_IGNORE_ATTRIBUTES,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/shared/ui"
import {
  hasSearchResults,
  normalizeSearchQuery,
  type GlobalSearchResults,
} from "../../domain/models/search-results"
import { useDebouncedValue } from "../hooks/use-debounced-value"
import { useGlobalSearch } from "../hooks/use-global-search"
import {
  getChatSearchDestination,
  getIssueSearchDestination,
  getOrganizationSearchDestination,
  getProjectSearchDestination,
  getSearchPageDestination,
  getUserSearchDestination,
  type SearchDestination,
} from "../search-navigation"

export interface SearchCommandDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

interface CommandEntry {
  readonly key: string
  readonly group: string
  readonly icon: React.ReactNode
  readonly primary: string
  readonly secondary?: string
  readonly destination: SearchDestination
}

function buildCommandEntries(
  results: GlobalSearchResults | undefined,
  trimmedQuery: string
): readonly CommandEntry[] {
  const entries: CommandEntry[] = []

  if (results) {
    for (const issue of results.issues) {
      entries.push({
        key: `issue-${issue.id}`,
        group: m.search_group_issues(),
        icon: <CircleDot className="size-4 shrink-0 text-muted-foreground" />,
        primary: `${issue.key} - ${issue.title}`,
        secondary: issue.projectName,
        destination: getIssueSearchDestination(issue),
      })
    }

    for (const project of results.projects) {
      entries.push({
        key: `project-${project.id}`,
        group: m.search_group_projects(),
        icon: <Folder className="size-4 shrink-0 text-muted-foreground" />,
        primary: project.name,
        secondary: project.organizationName,
        destination: getProjectSearchDestination(project),
      })
    }

    for (const org of results.organizations) {
      entries.push({
        key: `org-${org.id}`,
        group: m.search_group_organizations(),
        icon: <Building2 className="size-4 shrink-0 text-muted-foreground" />,
        primary: org.name,
        destination: getOrganizationSearchDestination(org),
      })
    }

    for (const chat of results.chats) {
      entries.push({
        key: `chat-${chat.id}`,
        group: m.search_group_chats(),
        icon: (
          <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
        ),
        primary: chat.name,
        secondary: chat.organizationName,
        destination: getChatSearchDestination(chat),
      })
    }

    for (const user of results.users) {
      entries.push({
        key: `user-${user.id}`,
        group: m.search_group_users(),
        icon: <User className="size-4 shrink-0 text-muted-foreground" />,
        primary: user.username,
        secondary: user.email,
        destination: getUserSearchDestination(user),
      })
    }
  }

  entries.push({
    key: trimmedQuery ? "search-page-query" : "search-page-empty",
    group: m.search_dialog_general_group(),
    icon: <Search className="size-4 shrink-0 text-muted-foreground" />,
    primary: trimmedQuery
      ? m.search_dialog_see_all({ query: trimmedQuery })
      : m.search_dialog_go_to_page(),
    destination: getSearchPageDestination(trimmedQuery),
  })

  return entries
}

export function SearchCommandDialog({
  open,
  onOpenChange,
}: SearchCommandDialogProps) {
  const navigate = useNavigate()
  const [query, setQuery] = React.useState("")
  const [activeIndex, setActiveIndex] = React.useState(0)
  const debouncedQuery = useDebouncedValue(query, 300)
  const trimmedDebouncedQuery = normalizeSearchQuery(debouncedQuery)
  const trimmedQuery = normalizeSearchQuery(query)

  const {
    data: results,
    isFetching,
    isError,
    refetch,
  } = useGlobalSearch(trimmedDebouncedQuery)

  const entries = React.useMemo(
    () =>
      buildCommandEntries(
        trimmedDebouncedQuery ? results : undefined,
        trimmedQuery
      ),
    [results, trimmedDebouncedQuery, trimmedQuery]
  )

  const boundedActiveIndex =
    entries.length > 0 ? Math.min(activeIndex, entries.length - 1) : 0

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery("")
      setActiveIndex(0)
    }
    onOpenChange(nextOpen)
  }

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery)
    setActiveIndex(0)
  }

  const handleSelect = (destination: SearchDestination) => {
    handleDialogOpenChange(false)
    void navigate(destination as Parameters<typeof navigate>[0])
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (entries.length === 0) {
      return
    }

    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % entries.length)
      return
    }

    if (event.key === "ArrowUp") {
      event.preventDefault()
      setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length)
      return
    }

    if (event.key === "Enter") {
      event.preventDefault()
      const selected = entries[boundedActiveIndex] ?? entries[0]
      if (selected) {
        handleSelect(selected.destination)
      }
    }
  }

  const groupedEntries = React.useMemo(() => {
    const groups: Array<{
      readonly label: string
      readonly items: Array<{
        readonly entry: CommandEntry
        readonly index: number
      }>
    }> = []

    entries.forEach((entry, index) => {
      const existing = groups.find((g) => g.label === entry.group)
      if (existing) {
        existing.items.push({ entry, index })
      } else {
        groups.push({ label: entry.group, items: [{ entry, index }] })
      }
    })

    return groups
  }, [entries])

  const showNoResults =
    !isFetching &&
    !isError &&
    trimmedDebouncedQuery.length > 0 &&
    results !== undefined &&
    !hasSearchResults(results)

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[18%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">{m.search_dialog_title()}</DialogTitle>
        <div className="flex items-center border-b border-border px-3">
          <Search
            className="mr-2 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            role="combobox"
            autoComplete="off"
            {...AUTOFILL_IGNORE_ATTRIBUTES}
            aria-expanded="true"
            aria-controls="global-search-listbox"
            aria-activedescendant={
              entries[boundedActiveIndex]
                ? `search-option-${entries[boundedActiveIndex].key}`
                : undefined
            }
            aria-label={m.search_dialog_placeholder()}
            placeholder={m.search_dialog_placeholder()}
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => handleQueryChange("")}
              aria-label={m.search_dialog_clear_aria_label()}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>

        <div
          id="global-search-listbox"
          role="listbox"
          className="max-h-96 overflow-y-auto p-2"
        >
          {isFetching && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>{m.search_dialog_loading()}</span>
            </div>
          )}

          {!isFetching && isError && (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm">
              <p className="text-destructive">{m.search_dialog_error()}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                {m.search_dialog_retry()}
              </Button>
            </div>
          )}

          {showNoResults && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {m.search_dialog_empty()}
            </div>
          )}

          {groupedEntries.map((group, groupIdx) => (
            <div
              key={group.label}
              className={cn(groupIdx > 0 && "mt-2 border-t border-border pt-2")}
            >
              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                {group.label}
              </div>
              {group.items.map(({ entry, index }) => {
                const isActive = index === boundedActiveIndex
                return (
                  <button
                    key={entry.key}
                    id={`search-option-${entry.key}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handleSelect(entry.destination)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors",
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent/60"
                    )}
                  >
                    {entry.icon}
                    <span className="truncate font-medium">
                      {entry.primary}
                    </span>
                    {entry.secondary ? (
                      <span className="ml-auto shrink-0 truncate pl-2 text-xs text-muted-foreground">
                        {entry.secondary}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
