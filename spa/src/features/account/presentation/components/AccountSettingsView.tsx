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
import { authKeys, useUserContext } from "@/features/authentication"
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
  createUpdateProfileUseCase,
} from "../../application/use-cases/account.use-cases"
import {
  createUpdateProfileSchema,
  type UpdateProfileFormValues,
} from "../../application/validation/update-profile.schema"
import { httpAccountGateway } from "../../infrastructure/adapters/http-account-gateway"

const updateProfileUseCase = createUpdateProfileUseCase(httpAccountGateway)
const exportPersonalDataUseCase =
  createExportPersonalDataUseCase(httpAccountGateway)
const deleteAccountUseCase = createDeleteAccountUseCase(httpAccountGateway)
const listOAuthConnectionsUseCase =
  createListOAuthConnectionsUseCase(httpAccountGateway)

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
  const [exportError, setExportError] = React.useState<string | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  const schema = React.useMemo(() => createUpdateProfileSchema(), [])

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
    },
  })

  const watchedUsername = useWatch({ control, name: "username" }) ?? ""
  const watchedEmail = useWatch({ control, name: "email" }) ?? ""
  const isProfileUnchanged =
    watchedUsername.trim() === (user?.username ?? "").trim() &&
    watchedEmail.trim().toLowerCase() ===
      (user?.email ?? "").trim().toLowerCase()

  React.useEffect(() => {
    if (user) {
      reset({
        username: user.username ?? "",
        email: user.email ?? "",
      })
    }
  }, [user, reset])

  const oauthQuery = useQuery({
    queryKey: ["account", "oauth-connections"],
    queryFn: async () => {
      const result = await listOAuthConnectionsUseCase.execute()
      if (!result.ok) {
        throw new Error(result.error.message)
      }
      return result.value
    },
  })

  const exportMutation = useMutation({
    mutationFn: () => exportPersonalDataUseCase.execute(),
    onSuccess: (result) => {
      if (!result.ok) {
        setExportError(result.error.message || m.account_export_error())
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
    mutationFn: () => deleteAccountUseCase.execute(),
    onSuccess: (result) => {
      if (!result.ok) {
        setDeleteError(result.error.message || m.account_delete_error())
        return
      }
      setDeleteDialogOpen(false)
      queryClient.clear()
      void navigate({ to: "/signin", replace: true })
    },
    onError: () => {
      setDeleteError(m.account_delete_error())
    },
  })

  const onProfileSubmit = async (values: UpdateProfileFormValues) => {
    setProfileNotice(null)
    const result = await updateProfileUseCase.execute({
      username: values.username,
      email: values.email,
      locale,
    })

    if (!result.ok) {
      setProfileNotice({
        kind: "error",
        message: result.error.message || m.account_profile_error(),
      })
      return
    }

    await queryClient.invalidateQueries({ queryKey: authKeys.currentUser() })
    setProfileNotice({
      kind: "success",
      message: result.value.emailChanged
        ? m.account_profile_email_changed()
        : m.account_profile_saved(),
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
                disabled={isSubmitting}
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
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
              {errors.email && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              disabled={isSubmitting || isProfileUnchanged}
              className="w-full sm:w-auto"
            >
              {isSubmitting && (
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              {isSubmitting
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
          {oauthQuery.data && oauthQuery.data.length > 0 ? (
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
              setDeleteDialogOpen(true)
            }}
          >
            <Trash2 className="mr-2 size-4 shrink-0" aria-hidden="true" />
            <span>{m.account_delete_button()}</span>
          </Button>
        </CardContent>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{m.account_delete_confirm_title()}</DialogTitle>
            <DialogDescription>
              {m.account_delete_confirm_description()}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleteDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {m.common_back()}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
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
