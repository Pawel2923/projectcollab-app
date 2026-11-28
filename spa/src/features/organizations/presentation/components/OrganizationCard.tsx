import { Link } from "@tanstack/react-router"
import { Users } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import type { Organization } from "../../domain/models/organization"
import { useOrganizationMembersQuery } from "../hooks/use-organizations"
import { OrganizationCardMenu } from "./OrganizationCardMenu"

export interface OrganizationCardProps {
  readonly organization: Organization
  readonly onMemberInvited?: (userDisplayName: string) => void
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
  onMemberInvited,
  onOrganizationDeleted,
}: OrganizationCardProps) {
  const membersQuery = useOrganizationMembersQuery(organization.id)
  const members = membersQuery.data ?? []

  return (
    <Card className="relative transition-colors hover:bg-hover">
      <Link
        aria-label={m.organizations_card_open_aria_label({
          name: organization.name,
        })}
        className="absolute inset-0 z-10 rounded-xl"
        to="/organizations/$organizationId/overview"
        params={{ organizationId: String(organization.id) }}
      />
      <CardHeader className="pointer-events-none relative">
        <CardTitle className="text-xl">{organization.name}</CardTitle>
        <CardDescription>{m.organizations_card_subtitle()}</CardDescription>
        <CardAction className="pointer-events-auto relative z-20">
          <OrganizationCardMenu
            organizationId={organization.id}
            organizationName={organization.name}
            existingMembers={members}
            onMemberInvited={onMemberInvited}
            onOrganizationDeleted={onOrganizationDeleted}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="pointer-events-none relative z-0 space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>
            {formatMemberCount(members.length, membersQuery.isLoading)}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
