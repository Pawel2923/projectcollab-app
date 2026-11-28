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
  RemoveOrganizationMemberError,
  UpdateOrganizationError,
  UpdateOrganizationMemberRoleError,
} from "../../domain/errors/organization-error"
import {
  DEFAULT_ORGANIZATIONS_PAGE_SIZE,
  type InvitableUser,
  type Organization,
  type OrganizationChatsOverview,
  type OrganizationMember,
  type OrganizationProjectsOverview,
  type PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  ArchiveOrganizationCommand,
  CreateOrganizationCommand,
  InviteOrganizationMemberCommand,
  RemoveOrganizationMemberCommand,
  UpdateOrganizationCommand,
  UpdateOrganizationMemberRoleCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationKeys } from "../../application/organization-keys"
import { archiveOrganizationUseCase } from "../../application/use-cases/archive-organization.use-case"
import {
  bulkUpdateOrganizationMemberRolesUseCase,
  type BulkUpdateOrganizationMemberRolesCommand,
  type BulkUpdateOrganizationMemberRolesResult,
} from "../../application/use-cases/bulk-update-organization-member-roles.use-case"
import { createOrganizationUseCase } from "../../application/use-cases/create-organization.use-case"
import { getOrganizationUseCase } from "../../application/use-cases/get-organization.use-case"
import { inviteOrganizationMemberUseCase } from "../../application/use-cases/invite-organization-member.use-case"
import { listInvitableUsersUseCase } from "../../application/use-cases/list-invitable-users.use-case"
import { listOrganizationMembersUseCase } from "../../application/use-cases/list-organization-members.use-case"
import { listOrganizationRecentChatsUseCase } from "../../application/use-cases/list-organization-recent-chats.use-case"
import { listOrganizationRecentProjectsUseCase } from "../../application/use-cases/list-organization-recent-projects.use-case"
import { listOrganizationsUseCase } from "../../application/use-cases/list-organizations.use-case"
import { removeOrganizationMemberUseCase } from "../../application/use-cases/remove-organization-member.use-case"
import { updateOrganizationMemberRoleUseCase } from "../../application/use-cases/update-organization-member-role.use-case"
import { updateOrganizationNameUseCase } from "../../application/use-cases/update-organization-name.use-case"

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

export function useOrganizationQuery(
  organizationId: number
): UseQueryResult<Organization, OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.detail(organizationId),
    queryFn: async () => {
      const result = await getOrganizationUseCase.execute(organizationId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    retry: (failureCount, error) => {
      if (error.kind === "not_found" || error.kind === "forbidden") {
        return false
      }
      return failureCount < 1
    },
  })
}

export function useOrganizationRecentProjectsQuery(
  organizationId: number,
  limit: number = 6
): UseQueryResult<OrganizationProjectsOverview, OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.recentProjects(organizationId),
    queryFn: async () => {
      const result = await listOrganizationRecentProjectsUseCase.execute(
        organizationId,
        limit
      )
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useOrganizationRecentChatsQuery(
  organizationId: number,
  limit: number = 5
): UseQueryResult<OrganizationChatsOverview, OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.recentChats(organizationId),
    queryFn: async () => {
      const result = await listOrganizationRecentChatsUseCase.execute(
        organizationId,
        limit
      )
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useUpdateOrganizationNameMutation(): UseMutationResult<
  Result<Organization, UpdateOrganizationError>,
  unknown,
  UpdateOrganizationCommand
> {
  return useMutation({
    mutationFn: (command: UpdateOrganizationCommand) =>
      updateOrganizationNameUseCase.execute(command),
  })
}

export function useUpdateOrganizationMemberRoleMutation(): UseMutationResult<
  Result<OrganizationMember, UpdateOrganizationMemberRoleError>,
  unknown,
  UpdateOrganizationMemberRoleCommand
> {
  return useMutation({
    mutationFn: (command: UpdateOrganizationMemberRoleCommand) =>
      updateOrganizationMemberRoleUseCase.execute(command),
  })
}

export function useBulkUpdateOrganizationMemberRolesMutation(): UseMutationResult<
  BulkUpdateOrganizationMemberRolesResult,
  unknown,
  BulkUpdateOrganizationMemberRolesCommand
> {
  return useMutation({
    mutationFn: (command: BulkUpdateOrganizationMemberRolesCommand) =>
      bulkUpdateOrganizationMemberRolesUseCase.execute(command),
  })
}

export function useRemoveOrganizationMemberMutation(): UseMutationResult<
  Result<void, RemoveOrganizationMemberError>,
  unknown,
  RemoveOrganizationMemberCommand
> {
  return useMutation({
    mutationFn: (command: RemoveOrganizationMemberCommand) =>
      removeOrganizationMemberUseCase.execute(command),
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

export function useOrganizationDetailRealtimeSync(
  organizationId: number,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient()

  useMercureSubscription({
    topics: [
      "/organizations",
      `/organization_members?organizationId=${organizationId}`,
    ],
    enabled,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.detail(organizationId),
      })
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.lists(),
      })
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.members(organizationId),
      })
    },
  })
}
