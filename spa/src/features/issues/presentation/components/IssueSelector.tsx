import * as React from "react"
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui"
import type { BoardIssue } from "../../domain/models/issue"
import { useSearchProjectIssuesQuery } from "../hooks/use-issues"

interface SelectedIssueMeta {
  readonly iri: string
  readonly key: string
  readonly title: string
}

export interface IssueSelectorProps {
  readonly id?: string
  readonly projectId: number
  readonly value: string | readonly string[]
  readonly onChange: (value: string | string[]) => void
  readonly multiple?: boolean
  readonly placeholder: string
  readonly excludeIssueId?: number
  readonly disabled?: boolean
  readonly className?: string
  readonly ariaLabel?: string
}

export function IssueSelector({
  id,
  projectId,
  value,
  onChange,
  multiple = false,
  placeholder,
  excludeIssueId,
  disabled = false,
  className,
  ariaLabel,
}: IssueSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [knownIssues, setKnownIssues] = React.useState<
    Readonly<Record<string, SelectedIssueMeta>>
  >({})

  const issuesQuery = useSearchProjectIssuesQuery(projectId, search, open)

  const issueLookup = React.useMemo(() => {
    const merged: Record<string, SelectedIssueMeta> = { ...knownIssues }
    for (const issue of issuesQuery.data ?? []) {
      merged[issue.iri] = {
        iri: issue.iri,
        key: issue.key,
        title: issue.title,
      }
    }
    return merged
  }, [issuesQuery.data, knownIssues])

  const filteredIssues: readonly BoardIssue[] = React.useMemo(() => {
    const raw = issuesQuery.data ?? []
    const active = raw.filter((issue) => !issue.isArchived)
    return typeof excludeIssueId === "number"
      ? active.filter((issue) => issue.id !== excludeIssueId)
      : active
  }, [excludeIssueId, issuesQuery.data])

  const selectedValues: readonly string[] = React.useMemo(() => {
    if (multiple) {
      return Array.isArray(value) ? value : []
    }
    return typeof value === "string" && value.length > 0 ? [value] : []
  }, [multiple, value])

  const handleSelect = (issue: BoardIssue) => {
    setKnownIssues((prev) => ({
      ...prev,
      [issue.iri]: { iri: issue.iri, key: issue.key, title: issue.title },
    }))

    if (multiple) {
      const currentValues = Array.isArray(value) ? value : []
      const nextValues = currentValues.includes(issue.iri)
        ? currentValues.filter((entry) => entry !== issue.iri)
        : [...currentValues, issue.iri]
      onChange(nextValues)
    } else {
      onChange(issue.iri)
      setOpen(false)
    }
  }

  const handleRemove = (
    issueIri: string,
    event: React.MouseEvent | React.KeyboardEvent
  ) => {
    event.stopPropagation()
    event.preventDefault()
    if (disabled) {
      return
    }
    if (multiple) {
      const currentValues = Array.isArray(value) ? value : []
      onChange(currentValues.filter((entry) => entry !== issueIri))
    } else {
      onChange("")
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (disabled) {
          return
        }
        setOpen(nextOpen)
        if (!nextOpen) {
          setSearch("")
        }
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel}
            disabled={disabled}
            className={cn(
              "h-auto min-h-9 w-full justify-between px-3 py-1.5 font-normal",
              selectedValues.length === 0 && "text-muted-foreground",
              className
            )}
          >
            {selectedValues.length > 0 ? (
              <div className="flex flex-1 flex-wrap gap-1 overflow-hidden text-left">
                {selectedValues.map((iri) => {
                  const meta = issueLookup[iri]
                  const displayKey = meta?.key ?? iri
                  return (
                    <span
                      key={iri}
                      className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                    >
                      <span>{displayKey}</span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(event) => handleRemove(iri, event)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            handleRemove(iri, event)
                          }
                        }}
                        className="cursor-pointer rounded-sm hover:text-destructive"
                        aria-label={m.issue_selector_remove_aria({
                          key: displayKey,
                        })}
                      >
                        <X className="size-3" aria-hidden="true" />
                      </span>
                    </span>
                  )
                })}
              </div>
            ) : (
              <span className="truncate">{placeholder}</span>
            )}
            <ChevronsUpDown
              className="ml-2 size-4 shrink-0 opacity-50"
              aria-hidden="true"
            />
          </Button>
        }
      />
      <PopoverContent className="w-80 p-0" align="start">
        <div className="border-b border-border p-2">
          <Input
            type="text"
            placeholder={m.issue_selector_search_placeholder()}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={m.issue_selector_search_placeholder()}
          />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          {issuesQuery.isLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2
                className="size-4 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {m.issue_selector_empty()}
            </div>
          ) : (
            filteredIssues.map((issue) => {
              const isSelected = selectedValues.includes(issue.iri)
              return (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => handleSelect(issue)}
                  className={cn(
                    "relative flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-left text-sm transition-colors outline-none hover:bg-accent hover:text-accent-foreground",
                    isSelected && "bg-accent"
                  )}
                >
                  <Check
                    className={cn(
                      "mr-2 size-4 shrink-0",
                      isSelected ? "opacity-100" : "opacity-0"
                    )}
                    aria-hidden="true"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{issue.key}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {issue.title}
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
