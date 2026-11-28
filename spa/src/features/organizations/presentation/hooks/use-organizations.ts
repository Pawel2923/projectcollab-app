import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { useMercureSubscription } from "@/shared/api"
import type { Result } from "@/shared/result"
import type {
  ArchiveOrganizationError,
  CreateOrganizationError,
  InviteOrganizationMemberError,
  OrganizationError,
} from "../../domain/errors/organization-error"
import {
  DEFAULT_ORGANIZATIONS_PAGE_SIZE,
  type InvitableUser,
  type Organization,
  type OrganizationMember,
  type PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  ArchiveOrganizationCommand,
  CreateOrganizationCommand,
  InviteOrganizationMemberCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationKeys } from "../../application/organization-keys"
import { archiveOrganizationUseCase } from "../../application/use-cases/archive-organization.use-case"
import { createOrganizationUseCase } from "../../application/use-cases/create-organization.use-case"
import { inviteOrganizationMemberUseCase } from "../../application/use-cases/invite-organization-member.use-case"
import { listInvitableUsersUseCase } from "../../application/use-cases/list-invitable-users.use-case"
import { listOrganizationMembersUseCase } from "../../application/use-cases/list-organization-members.use-case"
import { listOrganizationsUseCase } from "../../application/use-cases/list-organizations.use-case"

export function useOrganizationsQuery(
  page: number,
  itemsPerPage: number = DEFAULT_ORGANIZATIONS_PAGE_SIZE
): UseQueryResult<PaginatedOrganizations, OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.list(page, itemsPerPage),
    queryFn: async () => {
      const result = await listOrganizationsUseCase.execute({
        page,
        itemsPerPage,
      })
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useOrganizationMembersQuery(
  organizationId: number
): UseQueryResult<readonly OrganizationMember[], OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.members(organizationId),
    queryFn: async () => {
      const result =
        await listOrganizationMembersUseCase.execute(organizationId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useInvitableUsersQuery(
  enabled: boolean
): UseQueryResult<readonly InvitableUser[], OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.invitableUsers(),
    enabled,
    queryFn: async () => {
      const result = await listInvitableUsersUseCase.execute()
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useCreateOrganizationMutation(): UseMutationResult<
  Result<Organization, CreateOrganizationError>,
  unknown,
  CreateOrganizationCommand
> {
  return useMutation({
    mutationFn: (command: CreateOrganizationCommand) =>
      createOrganizationUseCase.execute(command),
  })
}

export function useArchiveOrganizationMutation(): UseMutationResult<
  Result<void, ArchiveOrganizationError>,
  unknown,
  ArchiveOrganizationCommand
> {
  return useMutation({
    mutationFn: (command: ArchiveOrganizationCommand) =>
      archiveOrganizationUseCase.execute(command),
  })
}

export function useInviteOrganizationMemberMutation(): UseMutationResult<
  Result<OrganizationMember, InviteOrganizationMemberError>,
  unknown,
  InviteOrganizationMemberCommand
> {
  return useMutation({
    mutationFn: (command: InviteOrganizationMemberCommand) =>
      inviteOrganizationMemberUseCase.execute(command),
  })
}

export function useOrganizationsRealtimeSync(enabled: boolean = true): void {
  const queryClient = useQueryClient()

  useMercureSubscription({
    topics: ["/organizations"],
    enabled,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.lists(),
      })
    },
  })
}
