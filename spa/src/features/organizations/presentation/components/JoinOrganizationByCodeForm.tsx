import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "@tanstack/react-router"
import { ArrowRightIcon, KeyRoundIcon, Loader2Icon } from "lucide-react"
import { useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/shared/ui"
import {
  createJoinOrganizationByCodeSchema,
  type JoinOrganizationByCodeFormData,
} from "../../application/validation/join-organization-by-code.schema"
import { extractAndNormalizeInvitationCode } from "../../domain/services/invitation-code"

export interface JoinOrganizationByCodeFormProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  readonly onCodeSubmitted?: (normalizedCode: string) => void
}

export function JoinOrganizationByCodeForm({
  className,
  onCodeSubmitted,
  ...props
}: JoinOrganizationByCodeFormProps) {
  const navigate = useNavigate()

  const schema = React.useMemo(
    () =>
      createJoinOrganizationByCodeSchema({
        required: m.organizations_join_code_required(),
        invalidFormat: m.organizations_join_code_invalid(),
      }),
    []
  )

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<JoinOrganizationByCodeFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: "",
    },
    mode: "onSubmit",
  })

  const onSubmit = async (data: JoinOrganizationByCodeFormData) => {
    const normalizedCode = extractAndNormalizeInvitationCode(data.code)
    if (onCodeSubmitted) {
      onCodeSubmitted(normalizedCode)
      return
    }

    await navigate({
      to: "/organizations/join/$code",
      params: { code: normalizedCode },
    })
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {m.organizations_join_card_title()}
          </CardTitle>
          <CardDescription>
            {m.organizations_join_card_description()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="grid gap-6">
              <div className="grid gap-2">
                <Label htmlFor="organization-invite-code">
                  {m.organizations_join_code_label()}
                </Label>
                <div className="relative">
                  <KeyRoundIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="organization-invite-code"
                    type="text"
                    placeholder={m.organizations_join_code_placeholder()}
                    autoComplete="off"
                    disabled={isSubmitting}
                    className="pl-9 font-mono"
                    aria-invalid={Boolean(errors.code)}
                    aria-describedby={
                      errors.code ? "organization-invite-code-error" : undefined
                    }
                    {...register("code")}
                  />
                </div>
                {errors.code?.message && (
                  <span
                    id="organization-invite-code-error"
                    className="text-sm text-destructive"
                    role="alert"
                  >
                    {errors.code.message}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant="outline"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <ArrowRightIcon className="size-4" />
                )}
                <span>{m.organizations_join_card_submit()}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
