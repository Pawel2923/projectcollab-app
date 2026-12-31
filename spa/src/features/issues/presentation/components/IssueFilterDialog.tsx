import * as React from "react"
import { Filter as FilterIcon, XIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import type {
  IssueFilterField,
  IssueFilterOperator,
  IssueFilterOption,
  IssuePriority,
} from "../../domain/models/issue"
import {
  getDefaultOperatorForField,
  getSupportedOperatorsForField,
  ISSUE_FILTER_FIELD_CONFIGS,
  ISSUE_FILTER_FIELDS,
  removeIssueFilter,
  upsertIssueFilter,
} from "../../domain/services/issue-query-options"
import {
  formatIssueFieldLabel,
  formatIssueFilterValueLabel,
  formatIssueOperatorLabel,
  formatIssuePriorityLabel,
  type IssueEntityLookup,
} from "../issue-labels"

export interface IssueFilterDialogProps {
  readonly filterOptions: readonly IssueFilterOption[]
  readonly onApplyFilters: (filters: readonly IssueFilterOption[]) => void
  readonly entityLookup: IssueEntityLookup
  readonly isLoadingEntities?: boolean
  readonly onOpenChange?: (open: boolean) => void
}

interface SelectOptionItem {
  readonly value: string
  readonly label: string
}

const PRIORITY_OPTIONS: readonly IssuePriority[] = [
  "low",
  "medium",
  "high",
  "critical",
]

export function IssueFilterDialog({
  filterOptions,
  onApplyFilters,
  entityLookup,
  isLoadingEntities = false,
  onOpenChange,
}: IssueFilterDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [draftFilters, setDraftFilters] = React.useState<
    readonly IssueFilterOption[]
  >([])
  const [filterField, setFilterField] = React.useState<IssueFilterField | null>(
    null
  )
  const [filterOperator, setFilterOperator] =
    React.useState<IssueFilterOperator>("exact")
  const [filterValue, setFilterValue] = React.useState("")

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    onOpenChange?.(open)
    if (open) {
      setDraftFilters(filterOptions)
      setFilterField(null)
      setFilterOperator("exact")
      setFilterValue("")
    }
  }

  const handleFieldChange = (field: IssueFilterField | null) => {
    setFilterField(field)
    setFilterValue("")
    setFilterOperator(field ? getDefaultOperatorForField(field) : "exact")
  }

  const availableOperators = filterField
    ? getSupportedOperatorsForField(filterField)
    : (["exact"] as readonly IssueFilterOperator[])

  const fieldConfig = filterField
    ? ISSUE_FILTER_FIELD_CONFIGS[filterField]
    : null

  const selectOptions: readonly SelectOptionItem[] = React.useMemo(() => {
    if (!filterField) {
      return []
    }

    switch (filterField) {
      case "priority":
        return PRIORITY_OPTIONS.map((priority) => ({
          value: priority,
          label: formatIssuePriorityLabel(priority),
        }))
      case "status":
        return entityLookup.statuses.map((status) => ({
          value: status.iri,
          label: status.value,
        }))
      case "type":
        return entityLookup.types.map((type) => ({
          value: type.iri,
          label: type.value,
        }))
      case "resolution":
        return entityLookup.resolutions.map((resolution) => ({
          value: resolution.iri,
          label: resolution.value,
        }))
      case "assignees":
      case "reporter":
        return entityLookup.members.map((entry) => ({
          value: `/core-api/users/${entry.member.id}`,
          label: entry.member.username || entry.member.email,
        }))
      default:
        return []
    }
  }, [entityLookup, filterField])

  const selectedOptionLabel = React.useMemo(() => {
    if (!filterValue) {
      return null
    }
    return (
      selectOptions.find((option) => option.value === filterValue)?.label ??
      filterValue
    )
  }, [filterValue, selectOptions])

  const handleAddFilter = () => {
    if (!filterField || !filterValue.trim()) {
      return
    }

    setDraftFilters((prev) =>
      upsertIssueFilter(prev, {
        field: filterField,
        operator: filterOperator,
        value: filterValue.trim(),
      })
    )
    setFilterField(null)
    setFilterOperator("exact")
    setFilterValue("")
  }

  const handleApply = () => {
    onApplyFilters(draftFilters)
    setIsOpen(false)
  }

  const handleReset = () => {
    setDraftFilters([])
    setFilterField(null)
    setFilterOperator("exact")
    setFilterValue("")
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button type="button" variant="secondary">
            <FilterIcon className="size-4" aria-hidden="true" />
            <span>{m.issues_filter_button()}</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[600px]" closeLabel={m.common_close()}>
        <DialogHeader>
          <DialogTitle>{m.issues_filter_dialog_title()}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {draftFilters.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                {m.issues_filter_active_label()}
              </p>
              {draftFilters.map((option, index) => (
                <div
                  key={`${option.field}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-tertiary px-3 py-2"
                >
                  <span className="text-sm">
                    {formatIssueFieldLabel(option.field)} –{" "}
                    {formatIssueOperatorLabel(option.operator)}:{" "}
                    {formatIssueFilterValueLabel(
                      option.field,
                      option.value,
                      entityLookup
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => removeIssueFilter(prev, index))
                    }
                    className="text-destructive transition-opacity hover:opacity-80"
                    aria-label={m.issues_filter_remove_aria_label()}
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{m.issues_filter_field_label()}</Label>
              <Select<IssueFilterField>
                value={filterField}
                onValueChange={handleFieldChange}
              >
                <SelectTrigger
                  className="w-full"
                  aria-label={m.issues_filter_field_label()}
                >
                  <SelectValue>
                    {filterField
                      ? formatIssueFieldLabel(filterField)
                      : m.issues_filter_field_placeholder()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ISSUE_FILTER_FIELDS.map((field) => (
                    <SelectItem key={field} value={field}>
                      {formatIssueFieldLabel(field)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filterField && (
              <div className="space-y-1.5">
                <Label>{m.issues_filter_operator_label()}</Label>
                <Select<IssueFilterOperator>
                  value={filterOperator}
                  onValueChange={(value) => {
                    if (value) setFilterOperator(value)
                  }}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-label={m.issues_filter_operator_label()}
                  >
                    <SelectValue>
                      {formatIssueOperatorLabel(filterOperator)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {availableOperators.map((op) => (
                      <SelectItem key={op} value={op}>
                        {formatIssueOperatorLabel(op)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {filterField && (
              <div className="space-y-1.5">
                <Label>{m.issues_filter_value_label()}</Label>
                {fieldConfig?.inputKind === "select" ? (
                  <Select<string>
                    value={filterValue || null}
                    onValueChange={(value) => setFilterValue(value ?? "")}
                    disabled={isLoadingEntities}
                  >
                    <SelectTrigger
                      className="w-full"
                      aria-label={m.issues_filter_value_label()}
                    >
                      <SelectValue>
                        {selectedOptionLabel ??
                          (isLoadingEntities
                            ? m.issues_filter_value_loading()
                            : m.issues_filter_value_select_placeholder())}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {selectOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : fieldConfig?.inputKind === "date" ? (
                  <Input
                    type="date"
                    aria-label={m.issues_filter_value_label()}
                    value={filterValue}
                    onChange={(event) => setFilterValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && filterValue.trim()) {
                        event.preventDefault()
                        handleAddFilter()
                      }
                    }}
                  />
                ) : (
                  <Input
                    type="text"
                    autoComplete="off"
                    aria-label={m.issues_filter_value_label()}
                    placeholder={
                      filterField === "estimated"
                        ? m.issues_filter_value_estimated_placeholder()
                        : m.issues_filter_value_text_placeholder()
                    }
                    value={filterValue}
                    onChange={(event) => setFilterValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && filterValue.trim()) {
                        event.preventDefault()
                        handleAddFilter()
                      }
                    }}
                  />
                )}
              </div>
            )}

            {filterField && (
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleAddFilter}
                  disabled={!filterValue.trim()}
                >
                  {m.issues_filter_add_button()}
                </Button>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          {draftFilters.length > 0 && (
            <Button type="button" variant="outline" onClick={handleReset}>
              <XIcon className="size-4" aria-hidden="true" />
              <span>{m.issues_filter_reset_button()}</span>
            </Button>
          )}
          <Button type="button" onClick={handleApply}>
            {m.issues_filter_apply_button()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
