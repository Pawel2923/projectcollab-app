import * as React from "react"
import { useUserContext } from "@/features/authentication"
import { canManageOrganization } from "../../domain/services/organization-permissions"
import {
  useOrganizationDetailRealtimeSync,
  useOrganizationMembersQuery,
  useOrganizationQuery,
} from "../hooks/use-organizations"
import { OrganizationDetailErrorState } from "./OrganizationDetailErrorState"
import { OrganizationSideNav } from "./OrganizationSideNav"

export interface OrganizationDetailsLayoutProps {
  readonly organizationId: number
  readonly children: React.ReactNode
}

export function OrganizationDetailsLayout({
  organizationId,
  children,
}: OrganizationDetailsLayoutProps) {
  const userContext = useUserContext()
  const organizationQuery = useOrganizationQuery(organizationId)
  const membersQuery = useOrganizationMembersQuery(organizationId)

  useOrganizationDetailRealtimeSync(organizationId, !organizationQuery.isError)

  if (organizationQuery.isError) {
    return (
      <OrganizationDetailErrorState
        kind={organizationQuery.error.kind}
        onRetry={() => void organizationQuery.refetch()}
        isRetrying={organizationQuery.isFetching}
      />
    )
  }

  const members = membersQuery.data ?? []
  const canManage = canManageOrganization(members, userContext?.user)

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col md:min-h-[calc(100vh-5.25rem)] lg:flex-row">
      <OrganizationSideNav
        organizationId={organizationId}
        organizationName={organizationQuery.data?.name}
        organizationImageUrl={organizationQuery.data?.imageUrl}
        isLoadingName={organizationQuery.isLoading}
        canManage={canManage}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
