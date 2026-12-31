import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  AccessibilityIcon,
  ChevronRightIcon,
  CookieIcon,
  Download,
  FileTextIcon,
  Loader2,
  ShieldAlert,
  ShieldCheckIcon,
  Trash2,
} from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import {
  authKeys,
  generateUserInitials,
  getUserDisplayName,
  useUserContext,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { useLocale } from "@/shared/i18n"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PageHeader,
} from "@/shared/ui"
import {
  createDeleteAccountUseCase,
  createExportPersonalDataUseCase,
  createListOAuthConnectionsUseCase,
  createRemoveProfileImageUseCase,
  createUpdateProfileUseCase,
  createUploadProfileImageUseCase,
} from "../../application/use-cases/account.use-cases"
import {
  createUpdateProfileSchema,
  type UpdateProfileFormValues,
} from "../../application/validation/update-profile.schema"
import type { AccountError } from "../../domain/models/account"
import { httpAccountGateway } from "../../infrastructure/adapters/http-account-gateway"
import {
  ProfileImageField,
  resolveProfileImageErrorMessage,
} from "./ProfileImageField"

function resolveAccountErrorMessage(
  error: AccountError,
  fallback: string
): string {
  switch (error.kind) {
    case "network":
      return m.account_error_network()
    case "server":
      return m.account_error_server()
    case "validation":
    case "unexpected":
      return error.message || fallback
  }
}

const updateProfileUseCase = createUpdateProfileUseCase(httpAccountGateway)
const uploadProfileImageUseCase =
  createUploadProfileImageUseCase(httpAccountGateway)
const removeProfileImageUseCase =
  createRemoveProfileImageUseCase(httpAccountGateway)
const exportPersonalDataUseCase =
  createExportPersonalDataUseCase(httpAccountGateway)
const deleteAccountUseCase = createDeleteAccountUseCase(httpAccountGateway)
const listOAuthConnectionsUseCase =
  createListOAuthConnectionsUseCase(httpAccountGateway)

type PendingProfileImageState =
  | { readonly kind: "none" }
  | {
      readonly kind: "upload"
      readonly blob: Blob
      readonly fileName: string
      readonly previewUrl: string
    }
  | { readonly kind: "remove" }

export function AccountSettingsView() {
  const userContext = useUserContext()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const user = userContext?.user ?? null
  const [profileNotice, setProfileNotice] = React.useState<{
    kind: "success" | "error"
    message: string
  } | null>(null)
  const [pendingImage, setPendingImage] =
    React.useState<PendingProfileImageState>({ kind: "none" })
  const [imageError, setImageError] = React.useState<string | null>(null)
  const [isSavingImage, setIsSavingImage] = React.useState(false)
  const [exportError, setExportError] = React.useState<string | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deletePassword, setDeletePassword] = React.useState("")

  const userHasPassword = user?.hasPassword !== false

  const pendingPreviewUrlRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    pendingPreviewUrlRef.current =
      pendingImage.kind === "upload" ? pendingImage.previewUrl : null
  }, [pendingImage])

  React.useEffect(() => {
    return () => {
      if (pendingPreviewUrlRef.current) {
        URL.revokeObjectURL(pendingPreviewUrlRef.current)
      }
    }
  }, [])

  const schema = React.useMemo(
    () =>
      createUpdateProfileSchema({
        currentEmail: user?.email,
        hasPassword: userHasPassword,
      }),
    [user?.email, userHasPassword]
  )

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      username: user?.username ?? "",
      email: user?.email ?? "",
      currentPassword: "",
    },
  })

  const watchedUsername = useWatch({ control, name: "username" }) ?? ""
  const watchedEmail = useWatch({ control, name: "email" }) ?? ""
  const hasEmailFieldChange =
    watchedEmail.trim().toLowerCase() !==
    (user?.email ?? "").trim().toLowerCase()
  const hasProfileFieldsChange =
    watchedUsername.trim() !== (user?.username ?? "").trim() ||
    hasEmailFieldChange

  const savedImageUrl =
    typeof user?.imageUrl === "string" && user.imageUrl.trim() !== ""
      ? user.imageUrl.trim()
      : null
  const displayedImageUrl =
    pendingImage.kind === "upload"
      ? pendingImage.previewUrl
      : pendingImage.kind === "remove"
        ? null
        : savedImageUrl
  const hasImageChange =
    pendingImage.kind === "upload" ||
    (pendingImage.kind === "remove" && savedImageUrl !== null)
  const isProfileUnchanged = !hasProfileFieldsChange && !hasImageChange
  const isProfileSaving = isSubmitting || isSavingImage

  React.useEffect(() => {
    if (user) {
      reset({
        username: user.username ?? "",
        email: user.email ?? "",
        currentPassword: "",
      })
    }
  }, [user, reset])

  const oauthQuery = useQuery({
    queryKey: ["account", "oauth-connections"],
    queryFn: async () => {
      const result = await listOAuthConnectionsUseCase.execute()
      if (!result.ok) {
        throw new Error(
          resolveAccountErrorMessage(result.error, m.account_oauth_error())
        )
      }
      return result.value
    },
  })

  const exportMutation = useMutation({
    mutationFn: () => exportPersonalDataUseCase.execute(),
    onSuccess: (result) => {
      if (!result.ok) {
        setExportError(
          resolveAccountErrorMessage(result.error, m.account_export_error())
        )
        return
      }
      setExportError(null)
      const url = URL.createObjectURL(result.value.blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = result.value.filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    },
    onError: () => {
      setExportError(m.account_export_error())
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (currentPassword?: string) =>
      deleteAccountUseCase.execute(
        currentPassword ? { currentPassword } : undefined
      ),
    onSuccess: async (result) => {
      if (!result.ok) {
        setDeleteError(
          resolveAccountErrorMessage(result.error, m.account_delete_error())
        )
        return
      }
      setDeletePassword("")
      setDeleteDialogOpen(false)
      await queryClient.cancelQueries()
      userContext?.setUser(null)
      queryClient.setQueryData(authKeys.currentUser(), null)
      queryClient.clear()
      void navigate({ to: "/signin", replace: true })
    },
    onError: () => {
      setDeleteError(m.account_delete_error())
    },
  })

  const handleStageImageUpload = (croppedBlob: Blob, fileName: string) => {
    setProfileNotice(null)
    setImageError(null)
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current)
    }
    const previewUrl = URL.createObjectURL(croppedBlob)
    setPendingImage({
      kind: "upload",
      blob: croppedBlob,
      fileName,
      previewUrl,
    })
  }

  const handleStageImageRemove = () => {
    setProfileNotice(null)
    setImageError(null)
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current)
      pendingPreviewUrlRef.current = null
    }
    if (savedImageUrl !== null) {
      setPendingImage({ kind: "remove" })
    } else {
      setPendingImage({ kind: "none" })
    }
  }

  const onProfileSubmit = async (values: UpdateProfileFormValues) => {
    setProfileNotice(null)
    setImageError(null)

    let emailChanged = false
    let completedUploadPreviewUrl: string | null = null
    let shouldClearPendingImage = false

    if (hasProfileFieldsChange) {
      const result = await updateProfileUseCase.execute({
        username: values.username,
        email: values.email,
        ...(hasEmailFieldChange && userHasPassword && values.currentPassword
          ? { currentPassword: values.currentPassword }
          : {}),
        locale,
      })

      if (!result.ok) {
        setProfileNotice({
          kind: "error",
          message: resolveAccountErrorMessage(
            result.error,
            m.account_profile_error()
          ),
        })
        return
      }

      emailChanged = result.value.emailChanged
    }

    if (pendingImage.kind === "upload") {
      setIsSavingImage(true)
      try {
        const uploadResult = await uploadProfileImageUseCase.execute({
          file: pendingImage.blob,
          fileName: pendingImage.fileName,
        })

        if (!uploadResult.ok) {
          if (hasProfileFieldsChange) {
            await queryClient.invalidateQueries({
              queryKey: authKeys.currentUser(),
            })
          }
          setImageError(resolveProfileImageErrorMessage(uploadResult.error))
          return
        }

        completedUploadPreviewUrl = pendingImage.previewUrl
        shouldClearPendingImage = true
      } finally {
        setIsSavingImage(false)
      }
    } else if (pendingImage.kind === "remove" && savedImageUrl !== null) {
      setIsSavingImage(true)
      try {
        const removeResult = await removeProfileImageUseCase.execute()
        if (!removeResult.ok) {
          if (hasProfileFieldsChange) {
            await queryClient.invalidateQueries({
              queryKey: authKeys.currentUser(),
            })
          }
          setImageError(
            removeResult.error.kind === "too_many_requests"
              ? m.account_profile_image_rate_limited()
              : m.account_profile_image_error()
          )
          return
        }

        shouldClearPendingImage = true
      } finally {
        setIsSavingImage(false)
      }
    }

    await queryClient.invalidateQueries({ queryKey: authKeys.currentUser() })
    if (shouldClearPendingImage) {
      setPendingImage({ kind: "none" })
    }
    if (completedUploadPreviewUrl) {
      URL.revokeObjectURL(completedUploadPreviewUrl)
    }
    if (emailChanged) {
      void navigate({ to: "/verify-email", replace: true })
      return
    }
    setProfileNotice({
      kind: "success",
      message: m.account_profile_saved(),
    })
  }

  const policyLinks = [
    {
      to: "/policy/privacy" as const,
      label: m.policy_hub_privacy_title(),
      icon: ShieldCheckIcon,
    },
    {
      to: "/policy/terms" as const,
      label: m.policy_hub_terms_title(),
      icon: FileTextIcon,
    },
    {
      to: "/policy/cookies" as const,
      label: m.policy_hub_cookies_title(),
      icon: CookieIcon,
    },
    {
      to: "/policy/accessibility" as const,
      label: m.policy_hub_accessibility_title(),
      icon: AccessibilityIcon,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.account_page_title()}
        description={m.account_page_description()}
      />

      <Card>
        <CardHeader>
          <CardTitle>{m.account_profile_title()}</CardTitle>
          <CardDescription>{m.account_profile_description()}</CardDescription>
        </CardHeader>
        <form
          onSubmit={(e) => void handleSubmit(onProfileSubmit)(e)}
          className="flex flex-col gap-6"
          noValidate
        >
          <CardContent className="space-y-4">
            {profileNotice && (
              <div
                role="alert"
                className={
                  profileNotice.kind === "error"
                    ? "rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    : "rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground"
                }
              >
                {profileNotice.message}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="account-username">
                {m.account_profile_username_label()}
              </Label>
              <Input
                id="account-username"
                autoComplete="username"
                disabled={isProfileSaving}
                aria-invalid={Boolean(errors.username)}
                {...register("username")}
              />
              {errors.username && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.username.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-email">
                {m.account_profile_email_label()}
              </Label>
              <Input
                id="account-email"
                type="email"
                autoComplete="email"
                disabled={isProfileSaving}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
              {errors.email && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            {hasEmailFieldChange && userHasPassword && (
              <div className="space-y-2">
                <Label htmlFor="account-current-password">
                  {m.account_current_password_label()}
                </Label>
                <Input
                  id="account-current-password"
                  type="password"
                  autoComplete="current-password"
                  disabled={isProfileSaving}
                  aria-invalid={Boolean(errors.currentPassword)}
                  {...register("currentPassword")}
                />
                <p className="text-xs text-muted-foreground">
                  {m.account_current_password_email_hint()}
                </p>
                {errors.currentPassword && (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.currentPassword.message}
                  </p>
                )}
              </div>
            )}

            <ProfileImageField
              initials={generateUserInitials(user)}
              displayName={getUserDisplayName(user)}
              imageUrl={displayedImageUrl}
              disabled={isProfileSaving}
              errorMessage={imageError}
              onErrorChange={setImageError}
              onStageUpload={handleStageImageUpload}
              onStageRemove={handleStageImageRemove}
            />
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              disabled={isProfileSaving || isProfileUnchanged}
              className="w-full sm:w-auto"
            >
              {isProfileSaving && (
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              {isProfileSaving
                ? m.account_profile_saving()
                : m.account_profile_save()}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.account_oauth_title()}</CardTitle>
          <CardDescription>{m.account_oauth_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          {oauthQuery.isPending ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>{m.account_oauth_loading()}</span>
            </div>
          ) : oauthQuery.isError ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive sm:flex-row sm:items-center"
            >
              <span>{m.account_oauth_error()}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void oauthQuery.refetch()}
              >
                {m.account_oauth_retry()}
              </Button>
            </div>
          ) : oauthQuery.data && oauthQuery.data.length > 0 ? (
            <ul className="divide-y divide-border rounded-md border border-border">
              {oauthQuery.data.map((conn) => (
                <li
                  key={conn.provider}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium capitalize">{conn.provider}</p>
                    {conn.providerEmail && (
                      <p className="text-xs break-all text-muted-foreground">
                        {conn.providerEmail}
                      </p>
                    )}
                  </div>
                  <Badge
                    variant={conn.needsReauth ? "destructive" : "secondary"}
                    className="shrink-0"
                  >
                    {conn.needsReauth
                      ? m.account_oauth_reauth_required()
                      : m.account_oauth_connected()}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {m.account_oauth_empty()}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.account_export_title()}</CardTitle>
          <CardDescription>{m.account_export_description()}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {exportError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {exportError}
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={exportMutation.isPending}
            onClick={() => exportMutation.mutate()}
            className="h-auto min-h-9 w-full py-2 text-center whitespace-normal sm:w-auto"
          >
            {exportMutation.isPending ? (
              <Loader2
                className="mr-2 size-4 shrink-0 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Download className="mr-2 size-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {exportMutation.isPending
                ? m.account_export_downloading()
                : m.account_export_button()}
            </span>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.account_policies_title()}</CardTitle>
          <CardDescription>{m.account_policies_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <nav
            aria-label={m.policy_hub_nav_aria_label()}
            className="grid gap-3 sm:grid-cols-2"
          >
            {policyLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                search={{ referer: "/account" }}
                className="group flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </span>
                <ChevronRightIcon
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </nav>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
            <span>{m.account_delete_title()}</span>
          </CardTitle>
          <CardDescription>{m.account_delete_description()}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {deleteError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {deleteError}
            </div>
          )}
          <Button
            type="button"
            variant="destructive"
            className="h-auto min-h-9 w-full py-2 text-center whitespace-normal sm:w-auto"
            onClick={() => {
              setDeleteError(null)
              setDeletePassword("")
              setDeleteDialogOpen(true)
            }}
          >
            <Trash2 className="mr-2 size-4 shrink-0" aria-hidden="true" />
            <span>{m.account_delete_button()}</span>
          </Button>
        </CardContent>
      </Card>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open)
          if (!open) {
            setDeletePassword("")
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{m.account_delete_confirm_title()}</DialogTitle>
            <DialogDescription>
              {m.account_delete_confirm_description()}
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {deleteError}
            </div>
          )}
          {userHasPassword && (
            <div className="space-y-2">
              <Label htmlFor="account-delete-current-password">
                {m.account_current_password_label()}
              </Label>
              <Input
                id="account-delete-current-password"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                disabled={deleteMutation.isPending}
                onChange={(event) => setDeletePassword(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {m.account_current_password_delete_hint()}
              </p>
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => {
                setDeletePassword("")
                setDeleteDialogOpen(false)
              }}
              className="w-full sm:w-auto"
            >
              {m.common_back()}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                deleteMutation.isPending ||
                (userHasPassword && deletePassword.length === 0)
              }
              onClick={() =>
                deleteMutation.mutate(
                  userHasPassword ? deletePassword : undefined
                )
              }
              className="w-full sm:w-auto"
            >
              {deleteMutation.isPending && (
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              {deleteMutation.isPending
                ? m.account_delete_deleting()
                : m.account_delete_confirm_cta()}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
