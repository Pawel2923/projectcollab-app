import * as React from "react"
import { Link } from "@tanstack/react-router"
import { ChevronDownIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { IssueReference } from "../../../domain/models/issue"

export interface IssueRelationsSectionProps {
  readonly organizationId: number
  readonly projectId: number
  readonly childrenIssues: readonly IssueReference[]
  readonly relatedByIssues: readonly IssueReference[]
}

interface CollapsibleRelationGroupProps {
  readonly title: string
  readonly emptyMessage: string
  readonly organizationId: number
  readonly projectId: number
  readonly references: readonly IssueReference[]
  readonly defaultOpen?: boolean
}

function formatReferenceLabel(reference: IssueReference): string {
  if (reference.key && reference.title) {
    return `${reference.key} – ${reference.title}`
  }
  return reference.title || reference.key || reference.iri
}

function CollapsibleRelationGroup({
  title,
  emptyMessage,
  organizationId,
  projectId,
  references,
  defaultOpen = true,
}: CollapsibleRelationGroupProps) {
  const [open, setOpen] = React.useState(defaultOpen)

  return (
    <div className="rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/40"
      >
        <span>
          {title}{" "}
          <span className="text-muted-foreground">({references.length})</span>
        </span>
        <ChevronDownIcon
          className={cn(
            "size-4 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="border-t border-border px-3.5 py-3">
          {references.length === 0 ? (
            <p className="text-sm text-muted-foreground">{emptyMessage}</p>
          ) : (
            <ul className="space-y-2">
              {references.map((reference) => (
                <li key={reference.iri}>
                  <Link
                    to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                    params={{
                      organizationId: String(organizationId),
                      projectId: String(projectId),
                      issueId: String(reference.id),
                    }}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <span className="truncate font-medium">
                      {formatReferenceLabel(reference)}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {m.issue_relations_open_hint()}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export function IssueRelationsSection({
  organizationId,
  projectId,
  childrenIssues,
  relatedByIssues,
}: IssueRelationsSectionProps) {
  return (
    <div className="space-y-3">
      <CollapsibleRelationGroup
        title={m.issue_relations_children_title()}
        emptyMessage={m.issue_relations_children_empty()}
        organizationId={organizationId}
        projectId={projectId}
        references={childrenIssues}
      />

      <CollapsibleRelationGroup
        title={m.issue_relations_inverse_title()}
        emptyMessage={m.issue_relations_inverse_empty()}
        organizationId={organizationId}
        projectId={projectId}
        references={relatedByIssues}
        defaultOpen={relatedByIssues.length > 0}
      />
    </div>
  )
}
