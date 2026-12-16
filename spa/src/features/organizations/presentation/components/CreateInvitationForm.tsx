import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CheckIcon,
  CopyIcon,
  Link2Icon,
  Loader2Icon,
  PlusIcon,
} from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import {
  INVITATION_EXPIRY_PRESETS,
  INVITATION_MAX_USES_PRESETS,
  createOrganizationInvitationSchema,
  toCreateOrganizationInvitationOptions,
  type CreateOrganizationInvitationFormData,
} from "../../application/validation/create-organization-invitation.schema"
import type {
  InvitationExpiryPreset,
  InvitationMaxUsesPreset,
  OrganizationInvitation,
} from "../../domain/models/organization-invitation"
import {
  buildOrganizationInvitationUrl,
  formatInvitationCodeDisplay,
} from "../../domain/services/invitation-code"
import { useCreateOrganizationInvitationMutation } from "../hooks/use-organizations"

export interface CreateInvitationFormProps {
  readonly organizationId: number
}

function formatExpiryLabel(preset: InvitationExpiryPreset): string {
  switch (preset) {
    case "1":
      return m.organizations_invite_expiry_1h()
    case "24":
      return m.organizations_invite_expiry_24h()
    case "168":
      return m.organizations_invite_expiry_7d()
    case "720":
      return m.organizations_invite_expiry_30d()
    case "never":
    default:
      return m.organizations_invite_expiry_never()
  }
}

function formatMaxUsesLabel(preset: InvitationMaxUsesPreset): string {
  if (preset === "unlimited") {
    return m.organizations_invite_max_uses_unlimited()
  }
  if (preset === "1") {
    return m.organizations_invite_max_uses_one()
  }
  return m.organizations_invite_max_uses_other({ count: preset })
}

function getInviteOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin
  }
  return ""
}

export function CreateInvitationForm({
  organizationId,
}: CreateInvitationFormProps) {
  const createMutation = useCreateOrganizationInvitationMutation()
  const [latestCreated, setLatestCreated] =
    React.useState<OrganizationInvitation | null>(null)
  const [copiedTarget, setCopiedTarget] = React.useState<
    "link" | "code" | null
  >(null)

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrganizationInvitationFormData>({
    resolver: zodResolver(createOrganizationInvitationSchema),
    defaultValues: {
      expiresInHours: "168",
      maxUses: "unlimited",
    },
  })

  const handleCopy = async (text: string, target: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedTarget(target)
      window.setTimeout(() => {
        setCopiedTarget((prev) => (prev === target ? null : prev))
      }, 2000)
    } catch {
      // Clipboard write may fail in restricted contexts
    }
  }

  const onSubmit = async (data: CreateOrganizationInvitationFormData) => {
    clearErrors()
    const options = toCreateOrganizationInvitationOptions(data)
    const result = await createMutation.mutateAsync({
      organizationId,
      expiresInHours: options.expiresInHours,
      maxUses: options.maxUses,
    })

    if (!result.ok) {
      setError("root", { message: m.organizations_invite_create_error() })
      return
    }

    setLatestCreated(result.value)
    setCopiedTarget(null)
  }

  const isPending = isSubmitting || createMutation.isPending
  const latestInviteUrl = latestCreated
    ? buildOrganizationInvitationUrl(
        latestCreated.code,
        getInviteOrigin(),
        import.meta.env.BASE_URL
      )
    : ""

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="invite-expiry-select">
              {m.organizations_invite_expiry_label()}
            </Label>
            <Controller
              control={control}
              name="expiresInHours"
              render={({ field }) => (
                <Select<InvitationExpiryPreset>
                  value={field.value}
                  onValueChange={(next) => {
                    if (next) {
                      field.onChange(next)
                    }
                  }}
                >
                  <SelectTrigger
                    id="invite-expiry-select"
                    className="w-full"
                    disabled={isPending}
                  >
                    <SelectValue>{formatExpiryLabel(field.value)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {INVITATION_EXPIRY_PRESETS.map((preset) => (
                      <SelectItem key={preset} value={preset}>
                        {formatExpiryLabel(preset)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="invite-max-uses-select">
              {m.organizations_invite_max_uses_label()}
            </Label>
            <Controller
              control={control}
              name="maxUses"
              render={({ field }) => (
                <Select<InvitationMaxUsesPreset>
                  value={field.value}
                  onValueChange={(next) => {
                    if (next) {
                      field.onChange(next)
                    }
                  }}
                >
                  <SelectTrigger
                    id="invite-max-uses-select"
                    className="w-full"
                    disabled={isPending}
                  >
                    <SelectValue>{formatMaxUsesLabel(field.value)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {INVITATION_MAX_USES_PRESETS.map((preset) => (
                      <SelectItem key={preset} value={preset}>
                        {formatMaxUsesLabel(preset)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        {errors.root?.message && (
          <div
            role="alert"
            className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
          >
            {errors.root.message}
          </div>
        )}

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <PlusIcon className="size-4" />
          )}
          <span>
            {isPending
              ? m.organizations_invite_generating()
              : m.organizations_invite_generate_button()}
          </span>
        </Button>
      </form>

      {latestCreated && (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {m.organizations_invite_created_banner()}
            </span>
            <code className="rounded bg-background/80 px-2 py-0.5 font-mono text-xs font-semibold">
              {formatInvitationCodeDisplay(latestCreated.code)}
            </code>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => void handleCopy(latestInviteUrl, "link")}
            >
              {copiedTarget === "link" ? (
                <CheckIcon className="size-3.5" />
              ) : (
                <Link2Icon className="size-3.5" />
              )}
              <span>
                {copiedTarget === "link"
                  ? m.organizations_invite_copied_link()
                  : m.organizations_invite_copy_link()}
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() =>
                void handleCopy(
                  formatInvitationCodeDisplay(latestCreated.code),
                  "code"
                )
              }
            >
              {copiedTarget === "code" ? (
                <CheckIcon className="size-3.5" />
              ) : (
                <CopyIcon className="size-3.5" />
              )}
              <span>
                {copiedTarget === "code"
                  ? m.organizations_invite_copied_code()
                  : m.organizations_invite_copy_code()}
              </span>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
