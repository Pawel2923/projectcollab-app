import { XIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import type {
  IssueFilterOption,
  IssueSortOption,
} from "../../domain/models/issue"
import {
  formatIssueFieldLabel,
  formatIssueFilterValueLabel,
  formatIssueOperatorLabel,
  formatSortDirectionLabel,
  type IssueEntityLookup,
} from "../issue-labels"

export interface ActiveIssueFiltersProps {
  readonly filterOptions: readonly IssueFilterOption[]
  readonly sortOptions: readonly IssueSortOption[]
  readonly entityLookup: IssueEntityLookup
  readonly onRemoveFilter: (index: number) => void
  readonly onRemoveSort: (index: number) => void
  readonly onClearAll: () => void
}

export function ActiveIssueFilters({
  filterOptions,
  sortOptions,
  entityLookup,
  onRemoveFilter,
  onRemoveSort,
  onClearAll,
}: ActiveIssueFiltersProps) {
  const totalActiveItems = filterOptions.length + sortOptions.length

  if (totalActiveItems === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {totalActiveItems > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-1.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/20"
          aria-label={m.issues_filter_clear_all_aria_label()}
        >
          <XIcon className="size-3.5" aria-hidden="true" />
          <span>
            {m.issues_filter_clear_all({ count: String(totalActiveItems) })}
          </span>
        </button>
      )}

      {sortOptions.map((option, index) => (
        <div
          key={`sort-${option.sortBy}-${index}`}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 text-sm text-secondary-foreground"
        >
          <span className="font-medium">
            {formatIssueFieldLabel(option.sortBy)}{" "}
            <span className="font-normal text-muted-foreground">
              {formatSortDirectionLabel(option.sortOrder).toLowerCase()}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onRemoveSort(index)}
            className="transition-colors hover:text-destructive"
            aria-label={m.issues_sort_remove_aria_label()}
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}

      {filterOptions.map((option, index) => (
        <div
          key={`filter-${option.field}-${index}`}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 text-sm text-secondary-foreground"
        >
          <span className="font-medium">
            {formatIssueFieldLabel(option.field)}{" "}
            <span className="font-normal text-muted-foreground">
              {formatIssueOperatorLabel(option.operator, true).toLowerCase()}
            </span>{" "}
            <span className="text-foreground">
              {formatIssueFilterValueLabel(
                option.field,
                option.value,
                entityLookup
              )}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onRemoveFilter(index)}
            className="transition-colors hover:text-destructive"
            aria-label={m.issues_filter_remove_aria_label()}
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
