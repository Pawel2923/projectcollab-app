import * as React from "react"
import { Inbox } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  StaticCard,
} from "@/shared/ui"
import type {
  IssueResolution,
  IssueStatus,
  ProjectSprint,
} from "../../../domain/models/issue"
import { segregateSprintsByStatus } from "../../../domain/services/sprints"
import { ActivateSprintDialog } from "./ActivateSprintDialog"
import { SprintAccordionItem, type SprintFeedback } from "./SprintAccordionItem"

export interface SprintsListProps {
  readonly organizationId: number
  readonly projectId: number
  readonly sprints: readonly ProjectSprint[]
  readonly canManageSprints: boolean
  readonly statuses: readonly IssueStatus[]
  readonly resolutions: readonly IssueResolution[]
  readonly onFeedback: (feedback: SprintFeedback) => void
}

interface SprintSectionProps {
  readonly value: string
  readonly title: string
  readonly sprints: readonly ProjectSprint[]
  readonly defaultExpandItems: boolean
  readonly organizationId: number
  readonly projectId: number
  readonly hasActiveSprint: boolean
  readonly canManageSprints: boolean
  readonly statuses: readonly IssueStatus[]
  readonly resolutions: readonly IssueResolution[]
  readonly onFeedback: (feedback: SprintFeedback) => void
}

function SprintStatusSection({
  value,
  title,
  sprints,
  defaultExpandItems,
  organizationId,
  projectId,
  hasActiveSprint,
  canManageSprints,
  statuses,
  resolutions,
  onFeedback,
}: SprintSectionProps) {
  const defaultValue = React.useMemo(
    () =>
      defaultExpandItems ? sprints.map((sprint) => String(sprint.id)) : [],
    [defaultExpandItems, sprints]
  )

  return (
    <AccordionItem
      value={value}
      className="w-full rounded-xl border border-border bg-card px-4 text-card-foreground last:border-b"
    >
      <AccordionTrigger className="hover:no-underline">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      </AccordionTrigger>
      <AccordionContent>
        <Accordion multiple defaultValue={defaultValue} className="grid gap-3">
          {sprints.map((sprint) => (
            <SprintAccordionItem
              key={sprint.id}
              organizationId={organizationId}
              projectId={projectId}
              sprint={sprint}
              hasActiveSprint={hasActiveSprint}
              canManageSprints={canManageSprints}
              statuses={statuses}
              resolutions={resolutions}
              onFeedback={onFeedback}
            />
          ))}
        </Accordion>
      </AccordionContent>
    </AccordionItem>
  )
}

export function SprintsList({
  organizationId,
  projectId,
  sprints,
  canManageSprints,
  statuses,
  resolutions,
  onFeedback,
}: SprintsListProps) {
  const { started, created, completed, archived } = React.useMemo(
    () => segregateSprintsByStatus(sprints),
    [sprints]
  )

  const hasActiveSprint = started.length > 0

  if (sprints.length === 0) {
    return (
      <StaticCard className="p-8 text-center text-muted-foreground">
        <div className="flex flex-col items-center gap-2">
          <Inbox className="size-10 opacity-60" aria-hidden="true" />
          <p className="text-sm">{m.sprints_empty_all()}</p>
        </div>
      </StaticCard>
    )
  }

  return (
    <Accordion
      multiple
      defaultValue={["active", "created"]}
      className="grid gap-3"
    >
      <AccordionItem
        value="active"
        className="w-full rounded-xl border border-border bg-card px-4 text-card-foreground last:border-b"
      >
        <AccordionTrigger className="hover:no-underline">
          <h2 className="text-lg font-semibold text-foreground">
            {m.sprints_section_active()}
          </h2>
        </AccordionTrigger>
        <AccordionContent>
          {started.length > 0 ? (
            <Accordion
              multiple
              defaultValue={started.map((sprint) => String(sprint.id))}
              className="grid gap-3"
            >
              {started.map((sprint) => (
                <SprintAccordionItem
                  key={sprint.id}
                  organizationId={organizationId}
                  projectId={projectId}
                  sprint={sprint}
                  hasActiveSprint={hasActiveSprint}
                  canManageSprints={canManageSprints}
                  statuses={statuses}
                  resolutions={resolutions}
                  onFeedback={onFeedback}
                />
              ))}
            </Accordion>
          ) : (
            <div className="space-y-3 py-2">
              <p className="text-center text-sm text-muted-foreground">
                {m.sprints_empty_active()}
              </p>
              {canManageSprints && created.length > 0 && (
                <ActivateSprintDialog
                  projectId={projectId}
                  createdSprints={created}
                  allSprints={sprints}
                  onActivated={(sprint) =>
                    onFeedback({
                      variant: "success",
                      message: m.sprints_activate_success({
                        name: sprint.name,
                      }),
                    })
                  }
                />
              )}
            </div>
          )}
        </AccordionContent>
      </AccordionItem>

      {created.length > 0 && (
        <SprintStatusSection
          value="created"
          title={m.sprints_section_created()}
          sprints={created}
          defaultExpandItems={true}
          organizationId={organizationId}
          projectId={projectId}
          hasActiveSprint={hasActiveSprint}
          canManageSprints={canManageSprints}
          statuses={statuses}
          resolutions={resolutions}
          onFeedback={onFeedback}
        />
      )}

      {completed.length > 0 && (
        <SprintStatusSection
          value="completed"
          title={m.sprints_section_completed()}
          sprints={completed}
          defaultExpandItems={false}
          organizationId={organizationId}
          projectId={projectId}
          hasActiveSprint={hasActiveSprint}
          canManageSprints={canManageSprints}
          statuses={statuses}
          resolutions={resolutions}
          onFeedback={onFeedback}
        />
      )}

      {archived.length > 0 && (
        <SprintStatusSection
          value="archived"
          title={m.sprints_section_archived()}
          sprints={archived}
          defaultExpandItems={false}
          organizationId={organizationId}
          projectId={projectId}
          hasActiveSprint={hasActiveSprint}
          canManageSprints={canManageSprints}
          statuses={statuses}
          resolutions={resolutions}
          onFeedback={onFeedback}
        />
      )}
    </Accordion>
  )
}
