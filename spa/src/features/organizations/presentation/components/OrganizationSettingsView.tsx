import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import { Trash2 } from "lucide-react"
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
import { canManageOrganization } from "../../domain/services/organization-permissions"
import {
  useOrganizationMembersQuery,
  useOrganizationQuery,
} from "../hooks/use-organizations"
import { DeleteOrganizationDialog } from "./DeleteOrganizationDialog"
import { OrganizationImageSettingsCard } from "./OrganizationImageSettingsCard"
import { UpdateOrganizationNameForm } from "./UpdateOrganizationNameForm"

export interface OrganizationSettingsViewProps {
  readonly organizationId: number
}

export function OrganizationSettingsView({
  organizationId,
}: OrganizationSettingsViewProps) {
  const userContext = useUserContext()
  const navigate = useNavigate()
  const organizationQuery = useOrganizationQuery(organizationId)
  const membersQuery = useOrganizationMembersQuery(organizationId)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  const members = membersQuery.data ?? []
  const currentUser = userContext?.user
  const isMembersLoaded = membersQuery.isSuccess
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

  if (isMembersLoaded && currentUser && !canManage) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.org_settings_title()}
        description={m.org_settings_description()}
      />

      {organizationQuery.isLoading ? (
        <div
          className="h-56 animate-pulse rounded-xl border bg-card/60"
          aria-busy="true"
        />
      ) : organizationQuery.data ? (
        <>
          <UpdateOrganizationNameForm
            organizationId={organizationId}
            currentName={organizationQuery.data.name}
          />
          <OrganizationImageSettingsCard
            organizationId={organizationId}
            organizationName={organizationQuery.data.name}
            imageUrl={organizationQuery.data.imageUrl}
          />
        </>
      ) : null}

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-xl text-destructive">
            {m.org_settings_danger_title()}
          </CardTitle>
          <CardDescription>
            {m.org_settings_danger_description()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>{m.org_settings_danger_delete_button()}</span>
          </Button>
        </CardContent>
      </Card>

      <DeleteOrganizationDialog
        organizationId={organizationId}
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onDeleted={() => {
          void navigate({ to: "/organizations", replace: true })
        }}
      />
    </div>
  )
}
