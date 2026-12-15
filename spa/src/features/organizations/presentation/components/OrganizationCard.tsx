import { Users } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  CardDescription,
  CardTitle,
  InteractiveCard,
  InteractiveCardAction,
  InteractiveCardContent,
  InteractiveCardHeader,
  InteractiveCardLink,
} from "@/shared/ui"
import type { Organization } from "../../domain/models/organization"
import { useOrganizationMembersQuery } from "../hooks/use-organizations"
import { OrganizationCardMenu } from "./OrganizationCardMenu"

export interface OrganizationCardProps {
  readonly organization: Organization
  readonly onOrganizationDeleted?: () => void
}

function formatMemberCount(count: number, isLoading: boolean): string {
  if (isLoading) {
    return m.organizations_member_count_loading()
  }
  if (count === 1) {
    return m.organizations_member_count_one()
  }
  return m.organizations_member_count_other({ count: String(count) })
}

export function OrganizationCard({
  organization,
  onOrganizationDeleted,
}: OrganizationCardProps) {
  const membersQuery = useOrganizationMembersQuery(organization.id)
  const members = membersQuery.data ?? []

  return (
    <InteractiveCard>
      <InteractiveCardLink
        aria-label={m.organizations_card_open_aria_label({
          name: organization.name,
        })}
        to="/organizations/$organizationId/overview"
        params={{ organizationId: String(organization.id) }}
      />
      <InteractiveCardHeader>
        <CardTitle className="text-xl">{organization.name}</CardTitle>
        <CardDescription>{m.organizations_card_subtitle()}</CardDescription>
        <InteractiveCardAction>
          <OrganizationCardMenu
            organizationId={organization.id}
            organizationName={organization.name}
            existingMembers={members}
            onOrganizationDeleted={onOrganizationDeleted}
          />
        </InteractiveCardAction>
      </InteractiveCardHeader>
      <InteractiveCardContent className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>
            {formatMemberCount(members.length, membersQuery.isLoading)}
          </span>
        </div>
      </InteractiveCardContent>
    </InteractiveCard>
  )
}
