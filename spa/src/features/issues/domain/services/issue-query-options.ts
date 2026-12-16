import type {
  IssueFilterField,
  IssueFilterOperator,
  IssueFilterOption,
  IssuePriority,
  IssueSortField,
  IssueSortOption,
} from "../models/issue"
import { parseEstimatedTime } from "./estimated-time"

export type IssueFilterFieldInputKind = "text" | "date" | "select"

export interface IssueFilterFieldConfig {
  readonly field: IssueFilterField
  readonly inputKind: IssueFilterFieldInputKind
  readonly operators: readonly IssueFilterOperator[]
}

export const ISSUE_FILTER_FIELD_CONFIGS: Readonly<
  Record<IssueFilterField, IssueFilterFieldConfig>
> = {
  title: { field: "title", inputKind: "text", operators: ["exact", "partial"] },
  description: {
    field: "description",
    inputKind: "text",
    operators: ["exact", "partial"],
  },
  priority: { field: "priority", inputKind: "select", operators: ["exact"] },
  status: { field: "status", inputKind: "select", operators: ["exact"] },
  type: { field: "type", inputKind: "select", operators: ["exact"] },
  resolution: {
    field: "resolution",
    inputKind: "select",
    operators: ["exact"],
  },
  assignees: {
    field: "assignees",
    inputKind: "select",
    operators: ["exact"],
  },
  reporter: {
    field: "reporter",
    inputKind: "select",
    operators: ["exact"],
  },
  endDate: {
    field: "endDate",
    inputKind: "date",
    operators: ["exact", "before", "after"],
  },
  estimated: {
    field: "estimated",
    inputKind: "text",
    operators: ["exact", "gt", "lt", "gte", "lte"],
  },
}

export const ISSUE_FILTER_FIELDS: readonly IssueFilterField[] = [
  "title",
  "description",
  "priority",
  "status",
  "type",
  "resolution",
  "assignees",
  "reporter",
  "endDate",
  "estimated",
]

export const ISSUE_SORT_FIELDS: readonly IssueSortField[] = [
  "title",
  "endDate",
  "priority",
  "createdAt",
]

const PRIORITY_TO_API_VALUE: Readonly<Record<IssuePriority, string>> = {
  low: "1",
  medium: "2",
  high: "3",
  critical: "4",
}

const SUFFIX_OPERATORS: ReadonlySet<IssueFilterOperator> = new Set([
  "before",
  "after",
  "gt",
  "lt",
  "gte",
  "lte",
])

export function getSupportedOperatorsForField(
  field: IssueFilterField
): readonly IssueFilterOperator[] {
  return ISSUE_FILTER_FIELD_CONFIGS[field].operators
}

export function getDefaultOperatorForField(
  field: IssueFilterField
): IssueFilterOperator {
  return ISSUE_FILTER_FIELD_CONFIGS[field].operators[0] ?? "exact"
}

export function upsertIssueFilter(
  filters: readonly IssueFilterOption[],
  nextFilter: IssueFilterOption
): readonly IssueFilterOption[] {
  const existingIndex = filters.findIndex(
    (item) => item.field === nextFilter.field
  )
  if (existingIndex < 0) {
    return [...filters, nextFilter]
  }
  return filters.map((item, idx) => (idx === existingIndex ? nextFilter : item))
}

export function removeIssueFilter(
  filters: readonly IssueFilterOption[],
  index: number
): readonly IssueFilterOption[] {
  return filters.filter((_, idx) => idx !== index)
}

export function upsertIssueSort(
  sorts: readonly IssueSortOption[],
  nextSort: IssueSortOption
): readonly IssueSortOption[] {
  const existingIndex = sorts.findIndex(
    (item) => item.sortBy === nextSort.sortBy
  )
  if (existingIndex < 0) {
    return [...sorts, nextSort]
  }
  return sorts.map((item, idx) => (idx === existingIndex ? nextSort : item))
}

export function removeIssueSort(
  sorts: readonly IssueSortOption[],
  index: number
): readonly IssueSortOption[] {
  return sorts.filter((_, idx) => idx !== index)
}

export function buildProjectIssuesSearchParams(
  projectId: number,
  sortOptions: readonly IssueSortOption[] = [],
  filterOptions: readonly IssueFilterOption[] = []
): URLSearchParams {
  const params = new URLSearchParams()
  params.set("projectId", String(projectId))
  params.set("pagination", "false")

  for (const option of sortOptions) {
    params.append(`order[${option.sortBy}]`, option.sortOrder)
  }

  for (const option of filterOptions) {
    let encodedValue = option.value.trim()
    if (!encodedValue) {
      continue
    }

    if (option.field === "priority") {
      encodedValue =
        PRIORITY_TO_API_VALUE[encodedValue as IssuePriority] ?? encodedValue
    } else if (option.field === "estimated") {
      const parsedMinutes = parseEstimatedTime(encodedValue)
      if (parsedMinutes !== null) {
        encodedValue = String(parsedMinutes)
      }
    }

    if (SUFFIX_OPERATORS.has(option.operator)) {
      params.append(`${option.field}[${option.operator}]`, encodedValue)
    } else {
      params.append(option.field, encodedValue)
    }
  }

  return params
}
