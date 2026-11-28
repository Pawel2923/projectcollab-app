import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  AlertCircle,
  CheckCircle2Icon,
  RefreshCw,
  UserPlus,
  XIcon,
} from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/shared/ui"
import type {
  OrganizationMember,
  OrganizationRoleValue,
} from "../../domain/models/organization"
import { canManageOrganization } from "../../domain/services/organization-permissions"
import {
  useBulkUpdateOrganizationMemberRolesMutation,
  useOrganizationMembersQuery,
  useUpdateOrganizationMemberRoleMutation,
} from "../hooks/use-organizations"
import { InviteOrganizationMemberDialog } from "./InviteOrganizationMemberDialog"
import { OrganizationMembersTable } from "./OrganizationMembersTable"
import { RemoveOrganizationMemberDialog } from "./RemoveOrganizationMemberDialog"

export interface OrganizationMembersViewProps {
  readonly organizationId: number
}

interface FeedbackBanner {
  readonly variant: "success" | "error"
  readonly message: string
}

export function OrganizationMembersView({
  organizationId,
}: OrganizationMembersViewProps) {
  const userContext = useUserContext()
  const navigate = useNavigate()
  const membersQuery = useOrganizationMembersQuery(organizationId)
  const updateRoleMutation = useUpdateOrganizationMemberRoleMutation()
  const bulkUpdateMutation = useBulkUpdateOrganizationMemberRolesMutation()

  const [inviteOpen, setInviteOpen] = React.useState(false)
  const [memberToRemove, setMemberToRemove] =
    React.useState<OrganizationMember | null>(null)
  const [feedback, setFeedback] = React.useState<FeedbackBanner | null>(null)

  const members = React.useMemo(
    () => membersQuery.data ?? [],
    [membersQuery.data]
  )
  const isMembersLoaded = membersQuery.isSuccess
  const currentUser = userContext?.user
  const canManage = canManageOrganization(members, currentUser)

  React.useEffect(() => {
    if (isMembersLoaded && currentUser && !canManage) {
      void navigate({
        to: "/organizations/$organizationId/overview",
        params: { organizationId: String(organizationId) },
        replace: true,
      })
    }
  }, [canManage, currentUser, isMembersLoaded, navigate, organizationId])

  const handleRoleChange = async (
    memberId: number,
    newRole: OrganizationRoleValue
  ) => {
    setFeedback(null)
    const result = await updateRoleMutation.mutateAsync({
      organizationId,
      memberId,
      role: newRole,
    })

    if (result.ok) {
      setFeedback({
        variant: "success",
        message: m.org_members_role_updated(),
      })
    } else {
      setFeedback({
        variant: "error",
        message: m.org_members_role_update_error(),
      })
    }
  }

  const handleBulkRoleChange = async (
    memberIds: readonly number[],
    newRole: OrganizationRoleValue
  ) => {
    setFeedback(null)
    const { succeededCount, failedCount } =
      await bulkUpdateMutation.mutateAsync({
        organizationId,
        memberIds,
        role: newRole,
      })

    if (failedCount === 0 && succeededCount > 0) {
      setFeedback({
        variant: "success",
        message:
          succeededCount === 1
            ? m.org_members_bulk_update_success_one()
            : m.org_members_bulk_update_success_other({
                count: String(succeededCount),
              }),
      })
    } else if (failedCount > 0) {
      const errorPart =
        failedCount === 1
          ? m.org_members_bulk_update_error_one()
          : m.org_members_bulk_update_error_other({
              count: String(failedCount),
            })
      const successPart =
        succeededCount > 0
          ? `${
              succeededCount === 1
                ? m.org_members_bulk_update_success_one()
                : m.org_members_bulk_update_success_other({
                    count: String(succeededCount),
                  })
            } `
          : ""
      setFeedback({
        variant: "error",
        message: `${successPart}${errorPart}`,
      })
    }
  }

  if (isMembersLoaded && currentUser && !canManage) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.org_members_title()}
        description={m.org_members_description()}
        actions={
          <Button type="button" onClick={() => setInviteOpen(true)}>
            <UserPlus className="size-4" aria-hidden="true" />
            <span>{m.org_members_invite_button()}</span>
          </Button>
        }
      />

      {feedback && (
        <div
          role={feedback.variant === "error" ? "alert" : "status"}
          className={
            feedback.variant === "error"
              ? "flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              : "flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
          }
        >
          <div className="flex items-center gap-2">
            {feedback.variant === "error" ? (
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2Icon
                className="size-4 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{feedback.message}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setFeedback(null)}
            aria-label={m.common_close()}
          >
            <XIcon className="size-3.5" />
          </Button>
        </div>
      )}

      {membersQuery.isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-12 animate-pulse rounded-lg border bg-card/60"
            />
          ))}
        </div>
      ) : membersQuery.isError ? (
        <Card role="alert">
          <CardHeader>
            <CardTitle>{m.org_members_load_error_title()}</CardTitle>
            <CardDescription>
              {m.org_members_load_error_description()}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              onClick={() => void membersQuery.refetch()}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>{m.organizations_retry_button()}</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <OrganizationMembersTable
          members={members}
          currentUserId={currentUser?.id}
          onRoleChange={handleRoleChange}
          onBulkRoleChange={handleBulkRoleChange}
          onRequestRemoveMember={setMemberToRemove}
        />
      )}

      <InviteOrganizationMemberDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        organizationId={organizationId}
        existingMembers={members}
        onInvited={(userDisplayName) => {
          setFeedback({
            variant: "success",
            message: m.organizations_invite_success({
              user: userDisplayName,
            }),
          })
        }}
      />

      <RemoveOrganizationMemberDialog
        organizationId={organizationId}
        member={memberToRemove}
        onOpenChange={(open) => {
          if (!open) {
            setMemberToRemove(null)
          }
        }}
        onRemoved={(memberDisplayName) => {
          setFeedback({
            variant: "success",
            message: m.org_members_remove_success({
              member: memberDisplayName,
            }),
          })
        }}
      />
    </div>
  )
}
