import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { useUserContext } from "@/features/authentication"
import {
  buildUserOrganizationMembersTopic,
  buildUserOrganizationsTopic,
  useMercureSubscription,
} from "@/shared/api"
import type { Result } from "@/shared/result"
import type {
  AcceptOrganizationInvitationError,
  ArchiveOrganizationError,
  CreateOrganizationError,
  CreateOrganizationInvitationError,
  OrganizationError,
  PreviewOrganizationInvitationError,
  RemoveOrganizationImageError,
  RemoveOrganizationMemberError,
  RevokeOrganizationInvitationError,
  UpdateOrganizationError,
  UpdateOrganizationMemberRoleError,
  UploadOrganizationImageError,
} from "../../domain/errors/organization-error"
import {
  DEFAULT_ORGANIZATIONS_PAGE_SIZE,
  type Organization,
  type OrganizationChatsOverview,
  type OrganizationImageMetadata,
  type OrganizationMember,
  type OrganizationProjectsOverview,
  type PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  AcceptedOrganizationInvitation,
  OrganizationInvitation,
  OrganizationInvitationPreview,
} from "../../domain/models/organization-invitation"
import type {
  AcceptOrganizationInvitationCommand,
  ArchiveOrganizationCommand,
  CreateOrganizationCommand,
  CreateOrganizationInvitationCommand,
  RemoveOrganizationImageCommand,
  RemoveOrganizationMemberCommand,
  RevokeOrganizationInvitationCommand,
  UpdateOrganizationCommand,
  UpdateOrganizationMemberRoleCommand,
  UploadOrganizationImageCommand,
} from "../../domain/ports/organization-gateway.port"
import { extractAndNormalizeInvitationCode } from "../../domain/services/invitation-code"
import { organizationKeys } from "../../application/organization-keys"
import { acceptOrganizationInvitationUseCase } from "../../application/use-cases/accept-organization-invitation.use-case"
import { archiveOrganizationUseCase } from "../../application/use-cases/archive-organization.use-case"
import {
  bulkUpdateOrganizationMemberRolesUseCase,
  type BulkUpdateOrganizationMemberRolesCommand,
  type BulkUpdateOrganizationMemberRolesResult,
} from "../../application/use-cases/bulk-update-organization-member-roles.use-case"
import { createOrganizationInvitationUseCase } from "../../application/use-cases/create-organization-invitation.use-case"
import { createOrganizationUseCase } from "../../application/use-cases/create-organization.use-case"
import { removeOrganizationImageUseCase } from "../../application/use-cases/remove-organization-image.use-case"
import { uploadOrganizationImageUseCase } from "../../application/use-cases/upload-organization-image.use-case"
import { getOrganizationUseCase } from "../../application/use-cases/get-organization.use-case"
import { listOrganizationInvitationsUseCase } from "../../application/use-cases/list-organization-invitations.use-case"
import { listOrganizationMembersUseCase } from "../../application/use-cases/list-organization-members.use-case"
import { listOrganizationRecentChatsUseCase } from "../../application/use-cases/list-organization-recent-chats.use-case"
import { listOrganizationRecentProjectsUseCase } from "../../application/use-cases/list-organization-recent-projects.use-case"
import { listOrganizationsUseCase } from "../../application/use-cases/list-organizations.use-case"
import { previewOrganizationInvitationUseCase } from "../../application/use-cases/preview-organization-invitation.use-case"
import { removeOrganizationMemberUseCase } from "../../application/use-cases/remove-organization-member.use-case"
import { revokeOrganizationInvitationUseCase } from "../../application/use-cases/revoke-organization-invitation.use-case"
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
  organizationId: number,
  enabled: boolean = true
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
    enabled: enabled && organizationId > 0,
  })
}

export function useOrganizationInvitationsQuery(
  organizationId: number,
  enabled: boolean = true
): UseQueryResult<readonly OrganizationInvitation[], OrganizationError> {
  return useQuery({
    queryKey: organizationKeys.invitations(organizationId),
    enabled,
    queryFn: async () => {
      const result =
        await listOrganizationInvitationsUseCase.execute(organizationId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useOrganizationInvitationPreviewQuery(
  rawCode: string,
  enabled: boolean = true
): UseQueryResult<
  OrganizationInvitationPreview,
  PreviewOrganizationInvitationError
> {
  const normalizedCode = extractAndNormalizeInvitationCode(rawCode)

  return useQuery({
    queryKey: organizationKeys.invitationPreview(normalizedCode),
    enabled: enabled && normalizedCode.length > 0,
    queryFn: async () => {
      const result =
        await previewOrganizationInvitationUseCase.execute(normalizedCode)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    retry: (failureCount, error) => {
      if (
        error.kind === "invitation_not_found" ||
        error.kind === "invitation_expired" ||
        error.kind === "invitation_revoked" ||
        error.kind === "invitation_max_uses_reached" ||
        error.kind === "too_many_requests" ||
        error.kind === "forbidden"
      ) {
        return false
      }
      return failureCount < 1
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

export function useCreateOrganizationInvitationMutation(): UseMutationResult<
  Result<OrganizationInvitation, CreateOrganizationInvitationError>,
  unknown,
  CreateOrganizationInvitationCommand
> {
  return useMutation({
    mutationFn: (command: CreateOrganizationInvitationCommand) =>
      createOrganizationInvitationUseCase.execute(command),
  })
}

export function useRevokeOrganizationInvitationMutation(): UseMutationResult<
  Result<void, RevokeOrganizationInvitationError>,
  unknown,
  RevokeOrganizationInvitationCommand
> {
  return useMutation({
    mutationFn: (command: RevokeOrganizationInvitationCommand) =>
      revokeOrganizationInvitationUseCase.execute(command),
  })
}

export function useAcceptOrganizationInvitationMutation(): UseMutationResult<
  Result<AcceptedOrganizationInvitation, AcceptOrganizationInvitationError>,
  unknown,
  AcceptOrganizationInvitationCommand
> {
  return useMutation({
    mutationFn: (command: AcceptOrganizationInvitationCommand) =>
      acceptOrganizationInvitationUseCase.execute(command),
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

export function useUploadOrganizationImageMutation(): UseMutationResult<
  Result<OrganizationImageMetadata, UploadOrganizationImageError>,
  unknown,
  UploadOrganizationImageCommand
> {
  return useMutation({
    mutationFn: (command: UploadOrganizationImageCommand) =>
      uploadOrganizationImageUseCase.execute(command),
  })
}

export function useRemoveOrganizationImageMutation(): UseMutationResult<
  Result<void, RemoveOrganizationImageError>,
  unknown,
  RemoveOrganizationImageCommand
> {
  return useMutation({
    mutationFn: (command: RemoveOrganizationImageCommand) =>
      removeOrganizationImageUseCase.execute(command),
  })
}

export function useOrganizationsRealtimeSync(enabled: boolean = true): void {
  const queryClient = useQueryClient()
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe = enabled && userId !== null && userId > 0

  useMercureSubscription({
    topics: canSubscribe ? [buildUserOrganizationsTopic(userId)] : [],
    enabled: canSubscribe,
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
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe = enabled && userId !== null && userId > 0

  useMercureSubscription({
    topics: canSubscribe
      ? [
          buildUserOrganizationsTopic(userId),
          buildUserOrganizationMembersTopic(userId, organizationId),
        ]
      : [],
    enabled: canSubscribe,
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
