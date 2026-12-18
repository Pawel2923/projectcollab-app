import * as React from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  Building2Icon,
  CheckCircle2Icon,
  Loader2Icon,
  UserPlusIcon,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  formatUtcDateTime,
  parseUtcInstant,
  type UtcIsoString,
} from "@/shared/datetime"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import type {
  AcceptOrganizationInvitationError,
  PreviewOrganizationInvitationError,
} from "../../domain/errors/organization-error"
import type { OrganizationInvitationPreview } from "../../domain/models/organization-invitation"
import {
  formatInvitationCodeDisplay,
  isInvitationJoinable,
} from "../../domain/services/invitation-code"
import { generateOrganizationAcronym } from "../../domain/services/organization-filtering"
import {
  useAcceptOrganizationInvitationMutation,
  useOrganizationInvitationPreviewQuery,
} from "../hooks/use-organizations"

export interface JoinOrganizationInvitationViewProps {
  readonly code: string
}

function resolveAcceptErrorMessage(
  error: AcceptOrganizationInvitationError
): string {
  switch (error.kind) {
    case "invitation_expired":
      return m.organizations_join_preview_expired_description()
    case "invitation_revoked":
      return m.organizations_join_preview_revoked_description()
    case "invitation_max_uses_reached":
      return m.organizations_join_preview_max_uses_description()
    case "invitation_not_found":
      return m.organizations_join_preview_not_found_description()
    case "member_already_exists":
      return m.organizations_join_preview_already_member_description()
    case "member_blocked":
      return m.organizations_join_preview_blocked_description()
    case "too_many_requests":
      return m.organizations_join_preview_rate_limited_description()
    default:
      return m.organizations_join_preview_error()
  }
}

function resolvePreviewFailureCopy(error: PreviewOrganizationInvitationError): {
  readonly title: string
  readonly description: string
} {
  switch (error.kind) {
    case "invitation_expired":
      return {
        title: m.organizations_join_preview_expired_title(),
        description: m.organizations_join_preview_expired_description(),
      }
    case "invitation_revoked":
      return {
        title: m.organizations_join_preview_revoked_title(),
        description: m.organizations_join_preview_revoked_description(),
      }
    case "invitation_max_uses_reached":
      return {
        title: m.organizations_join_preview_max_uses_title(),
        description: m.organizations_join_preview_max_uses_description(),
      }
    case "too_many_requests":
      return {
        title: m.organizations_join_preview_rate_limited_title(),
        description: m.organizations_join_preview_rate_limited_description(),
      }
    default:
      return {
        title: m.organizations_join_preview_not_found_title(),
        description: m.organizations_join_preview_not_found_description(),
      }
  }
}

function resolveUnavailableStatusCopy(
  status: OrganizationInvitationPreview["status"]
): {
  readonly title: string
  readonly description: string
} | null {
  switch (status) {
    case "expired":
      return {
        title: m.organizations_join_preview_expired_title(),
        description: m.organizations_join_preview_expired_description(),
      }
    case "revoked":
      return {
        title: m.organizations_join_preview_revoked_title(),
        description: m.organizations_join_preview_revoked_description(),
      }
    case "max_uses_reached":
      return {
        title: m.organizations_join_preview_max_uses_title(),
        description: m.organizations_join_preview_max_uses_description(),
      }
    default:
      return null
  }
}

function renderFailureCard(failure: {
  readonly title: string
  readonly description: string
}): React.ReactNode {
  return (
    <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-md items-center justify-center p-4">
      <Card className="w-full text-center" role="alert">
        <CardHeader>
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircleIcon className="size-6" />
          </div>
          <CardTitle>{failure.title}</CardTitle>
          <CardDescription>{failure.description}</CardDescription>
        </CardHeader>
        <CardFooter className="justify-center">
          <Button variant="outline" render={<Link to="/organizations" />}>
            <ArrowLeftIcon className="size-4" />
            <span>{m.org_detail_back_to_organizations()}</span>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

function resolveBlockedPreviewCopy(preview: OrganizationInvitationPreview): {
  readonly title: string
  readonly description: string
} | null {
  if (!preview.isBlocked) {
    return null
  }

  return {
    title: m.organizations_join_preview_blocked_title(),
    description: m.organizations_join_preview_blocked_description(),
  }
}

function renderExpiryNote(expiresAt: UtcIsoString | null): React.ReactNode {
  if (!expiresAt || parseUtcInstant(expiresAt) === null) {
    return m.organizations_invite_expires_never()
  }

  const formatted = formatUtcDateTime(expiresAt, {
    preset: "dateTime",
  })

  return (
    <time dateTime={expiresAt}>
      {m.organizations_invite_expires_at({ date: formatted })}
    </time>
  )
}

export function JoinOrganizationInvitationView({
  code,
}: JoinOrganizationInvitationViewProps) {
  const navigate = useNavigate()
  const previewQuery = useOrganizationInvitationPreviewQuery(code)
  const acceptMutation = useAcceptOrganizationInvitationMutation()
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const handleJoin = async () => {
    setSubmitError(null)
    try {
      const result = await acceptMutation.mutateAsync({ code })
      if (!result.ok) {
        if (
          result.error.kind === "member_already_exists" &&
          previewQuery.data?.organizationId
        ) {
          await navigate({
            to: "/organizations/$organizationId/overview",
            params: {
              organizationId: String(previewQuery.data.organizationId),
            },
          })
          return
        }

        setSubmitError(resolveAcceptErrorMessage(result.error))
        return
      }

      await navigate({
        to: "/organizations/$organizationId/overview",
        params: { organizationId: String(result.value.organizationId) },
      })
    } catch {
      setSubmitError(m.organizations_join_preview_error())
    }
  }

  if (previewQuery.isLoading) {
    return (
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-md items-center justify-center p-4">
        <Card className="w-full text-center" aria-busy="true">
          <CardHeader>
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-muted">
              <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            </div>
            <CardTitle>
              {m.organizations_join_preview_loading_title()}
            </CardTitle>
            <CardDescription>
              {m.organizations_join_preview_loading_description()}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (previewQuery.isError || !previewQuery.data) {
    const failure = previewQuery.error
      ? resolvePreviewFailureCopy(previewQuery.error)
      : {
          title: m.organizations_join_preview_not_found_title(),
          description: m.organizations_join_preview_not_found_description(),
        }

    return renderFailureCard(failure)
  }

  const preview = previewQuery.data
  const unavailableCopy = resolveUnavailableStatusCopy(preview.status)
  if (unavailableCopy) {
    return renderFailureCard(unavailableCopy)
  }

  const acronym = generateOrganizationAcronym(preview.organizationName)
  const formattedCode = formatInvitationCodeDisplay(preview.code)
  const inactiveCopy = resolveBlockedPreviewCopy(preview)
  const canJoin = isInvitationJoinable(preview)

  return (
    <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-md items-center justify-center p-4">
      <Card className="w-full">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-lg font-bold text-primary">
            {acronym || <Building2Icon className="size-6" />}
          </div>
          <CardDescription>
            {m.organizations_join_preview_title()}
          </CardDescription>
          <CardTitle className="text-2xl">{preview.organizationName}</CardTitle>
          <div className="pt-1">
            <Badge variant="secondary" className="font-mono">
              {m.organizations_join_preview_code_badge({
                code: formattedCode,
              })}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-center">
          {preview.alreadyMember ? (
            <div
              role="status"
              className="flex items-center justify-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
            >
              <CheckCircle2Icon className="size-4 shrink-0" />
              <span>
                {m.organizations_join_preview_already_member_description()}
              </span>
            </div>
          ) : inactiveCopy ? (
            <div
              role="alert"
              className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <p className="font-medium">{inactiveCopy.title}</p>
              <p>{inactiveCopy.description}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {renderExpiryNote(preview.expiresAt)}
            </p>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
            >
              {submitError}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="w-full sm:flex-1"
            render={<Link to="/organizations" />}
          >
            <ArrowLeftIcon className="size-4" />
            <span>{m.org_detail_back_to_organizations()}</span>
          </Button>

          {preview.alreadyMember ? (
            <Button
              className="w-full sm:flex-1"
              render={
                <Link
                  to="/organizations/$organizationId/overview"
                  params={{ organizationId: String(preview.organizationId) }}
                />
              }
            >
              <span>{m.organizations_join_preview_open_org_button()}</span>
            </Button>
          ) : canJoin ? (
            <Button
              type="button"
              className="w-full sm:flex-1"
              disabled={acceptMutation.isPending}
              onClick={() => void handleJoin()}
            >
              {acceptMutation.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <UserPlusIcon className="size-4" />
              )}
              <span>
                {acceptMutation.isPending
                  ? m.organizations_join_preview_joining()
                  : m.organizations_join_preview_confirm_button()}
              </span>
            </Button>
          ) : null}
        </CardFooter>
      </Card>
    </div>
  )
}
