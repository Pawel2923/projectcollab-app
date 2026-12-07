import * as React from "react"
import { ArrowUpDown, XIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import type {
  IssueSortDirection,
  IssueSortField,
  IssueSortOption,
} from "../../domain/models/issue"
import {
  ISSUE_SORT_FIELDS,
  removeIssueSort,
  upsertIssueSort,
} from "../../domain/services/issue-query-options"
import {
  formatIssueFieldLabel,
  formatSortDirectionLabel,
} from "../issue-labels"

export interface IssueSortPopoverProps {
  readonly sortOptions: readonly IssueSortOption[]
  readonly onChangeSortOptions: (options: readonly IssueSortOption[]) => void
}

export function IssueSortPopover({
  sortOptions,
  onChangeSortOptions,
}: IssueSortPopoverProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [sortBy, setSortBy] = React.useState<IssueSortField | null>(null)
  const [sortOrder, setSortOrder] = React.useState<IssueSortDirection | null>(
    null
  )

  const commitSort = (
    nextField: IssueSortField | null,
    nextOrder: IssueSortDirection | null
  ) => {
    if (!nextField || !nextOrder) {
      return
    }
    onChangeSortOptions(
      upsertIssueSort(sortOptions, { sortBy: nextField, sortOrder: nextOrder })
    )
    setSortBy(null)
    setSortOrder(null)
  }

  const handleSortByChange = (value: IssueSortField | null) => {
    setSortBy(value)
    if (value && sortOrder) {
      commitSort(value, sortOrder)
    }
  }

  const handleSortOrderChange = (value: IssueSortDirection | null) => {
    setSortOrder(value)
    if (sortBy && value) {
      commitSort(sortBy, value)
    }
  }

  const handleReset = () => {
    onChangeSortOptions([])
    setSortBy(null)
    setSortOrder(null)
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button type="button" variant="secondary">
            <ArrowUpDown className="size-4" aria-hidden="true" />
            <span>{m.issues_sort_button()}</span>
          </Button>
        }
      />

      <PopoverContent className="flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-medium text-foreground">
            {m.issues_sort_title()}
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setIsOpen(false)}
            aria-label={m.common_close()}
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </Button>
        </div>

        {sortOptions.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              {m.issues_sort_active_label()}
            </p>
            {sortOptions.map((option, index) => (
              <div
                key={`${option.sortBy}-${index}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-tertiary px-3 py-2"
              >
                <span className="text-sm">
                  {formatIssueFieldLabel(option.sortBy)} –{" "}
                  {formatSortDirectionLabel(option.sortOrder)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeSortOptions(removeIssueSort(sortOptions, index))
                  }
                  className="text-destructive transition-opacity hover:opacity-80"
                  aria-label={m.issues_sort_remove_aria_label()}
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-3">
          <div className="flex-1">
            <Select<IssueSortField>
              value={sortBy}
              onValueChange={handleSortByChange}
            >
              <SelectTrigger
                className="w-full"
                aria-label={m.issues_sort_field_placeholder()}
              >
                <SelectValue>
                  {sortBy
                    ? formatIssueFieldLabel(sortBy)
                    : m.issues_sort_field_placeholder()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {ISSUE_SORT_FIELDS.map((field) => (
                  <SelectItem key={field} value={field}>
                    {formatIssueFieldLabel(field)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1">
            <Select<IssueSortDirection>
              value={sortOrder}
              onValueChange={handleSortOrderChange}
            >
              <SelectTrigger
                className="w-full"
                aria-label={m.issues_sort_direction_placeholder()}
              >
                <SelectValue>
                  {sortOrder
                    ? formatSortDirectionLabel(sortOrder)
                    : m.issues_sort_direction_placeholder()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">{m.issues_sort_asc()}</SelectItem>
                <SelectItem value="desc">{m.issues_sort_desc()}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {sortOptions.length > 0 && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={handleReset}
          >
            <XIcon className="size-4" aria-hidden="true" />
            <span>{m.issues_sort_reset_button()}</span>
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
