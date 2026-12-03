import * as React from "react"
import {
  CheckIcon,
  CopyIcon,
  Link2Icon,
  Loader2Icon,
  Trash2Icon,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  formatUtcDateTime,
  parseUtcInstant,
  type UtcIsoString,
} from "@/shared/datetime"
import { Badge, Button } from "@/shared/ui"
import type { OrganizationInvitation } from "../../domain/models/organization-invitation"
import {
  buildOrganizationInvitationUrl,
  formatInvitationCodeDisplay,
} from "../../domain/services/invitation-code"
import {
  useOrganizationInvitationsQuery,
  useRevokeOrganizationInvitationMutation,
} from "../hooks/use-organizations"

export interface ActiveInvitationsListProps {
  readonly organizationId: number
  readonly enabled: boolean
}

function renderExpiration(expiresAt: UtcIsoString | null): React.ReactNode {
  if (!expiresAt || parseUtcInstant(expiresAt) === null) {
    return m.organizations_invite_expires_never()
  }

  const formatted = formatUtcDateTime(expiresAt, {
    intlOptions: {
      dateStyle: "short",
      timeStyle: "short",
    },
  })

  return (
    <time dateTime={expiresAt}>
      {m.organizations_invite_expires_at({ date: formatted })}
    </time>
  )
}

function formatUses(invitation: OrganizationInvitation): string {
  if (invitation.maxUses === null) {
    return m.organizations_invite_uses_unlimited({
      used: String(invitation.usesCount),
    })
  }
  return m.organizations_invite_uses_limited({
    used: String(invitation.usesCount),
    max: String(invitation.maxUses),
  })
}

export function ActiveInvitationsList({
  organizationId,
  enabled,
}: ActiveInvitationsListProps) {
  const invitationsQuery = useOrganizationInvitationsQuery(
    organizationId,
    enabled
  )
  const revokeMutation = useRevokeOrganizationInvitationMutation()

  const [revokingId, setRevokingId] = React.useState<number | null>(null)
  const [revokeError, setRevokeError] = React.useState<string | null>(null)
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null)

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 2000)
    } catch {
      // Clipboard write may fail in restricted contexts
    }
  }

  const handleRevoke = async (invitationId: number) => {
    setRevokeError(null)
    setRevokingId(invitationId)
    try {
      const result = await revokeMutation.mutateAsync({
        organizationId,
        invitationId,
      })
      if (!result.ok) {
        setRevokeError(m.organizations_invite_revoke_error())
      }
    } catch {
      setRevokeError(m.organizations_invite_revoke_error())
    } finally {
      setRevokingId(null)
    }
  }

  const invitations = invitationsQuery.data ?? []
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : ""

  return (
    <div className="space-y-2 border-t border-border pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">
          {m.organizations_invite_active_title()}
        </h3>
        {!invitationsQuery.isLoading && (
          <Badge variant="secondary">{invitations.length}</Badge>
        )}
      </div>

      {revokeError && (
        <div
          role="alert"
          className="rounded-md bg-destructive/15 p-2.5 text-xs text-destructive"
        >
          {revokeError}
        </div>
      )}

      {invitationsQuery.isLoading ? (
        <div className="flex items-center justify-center py-6">
          <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : invitationsQuery.isError ? (
        <div
          role="alert"
          className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
        >
          {m.organizations_invite_load_error()}
        </div>
      ) : invitations.length === 0 ? (
        <div className="rounded-md border py-6 text-center text-sm text-muted-foreground">
          {m.organizations_invite_active_empty()}
        </div>
      ) : (
        <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {invitations.map((invitation) => {
            const formattedCode = formatInvitationCodeDisplay(invitation.code)
            const inviteUrl = buildOrganizationInvitationUrl(
              invitation.code,
              origin,
              import.meta.env.BASE_URL
            )
            const isRevoking = revokingId === invitation.id
            const linkKey = `link-${invitation.id}`
            const codeKey = `code-${invitation.id}`

            return (
              <div
                key={invitation.id}
                className="flex flex-col gap-2 rounded-lg border bg-card p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-sm font-semibold tracking-wide">
                    {formattedCode}
                  </code>
                  <span className="text-xs text-muted-foreground">
                    {formatUses(invitation)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {renderExpiration(invitation.expiresAt)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => void handleCopy(inviteUrl, linkKey)}
                    >
                      {copiedKey === linkKey ? (
                        <CheckIcon className="size-3" />
                      ) : (
                        <Link2Icon className="size-3" />
                      )}
                      <span>
                        {copiedKey === linkKey
                          ? m.organizations_invite_copied_link()
                          : m.organizations_invite_copy_link()}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => void handleCopy(formattedCode, codeKey)}
                    >
                      {copiedKey === codeKey ? (
                        <CheckIcon className="size-3" />
                      ) : (
                        <CopyIcon className="size-3" />
                      )}
                      <span>
                        {copiedKey === codeKey
                          ? m.organizations_invite_copied_code()
                          : m.organizations_invite_copy_code()}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="text-destructive hover:text-destructive"
                      disabled={isRevoking}
                      aria-label={m.organizations_invite_revoke_aria_label({
                        code: formattedCode,
                      })}
                      onClick={() => void handleRevoke(invitation.id)}
                    >
                      {isRevoking ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2Icon className="size-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
