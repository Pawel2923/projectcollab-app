import * as React from "react"
import { CheckIcon, ImagePlusIcon, Loader2Icon, Trash2Icon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import type {
  RemoveOrganizationImageError,
  UploadOrganizationImageError,
} from "../../domain/errors/organization-error"
import { validateOrganizationImageFile } from "../../domain/services/organization-image-validation"
import {
  useRemoveOrganizationImageMutation,
  useUploadOrganizationImageMutation,
} from "../hooks/use-organizations"
import { OrganizationAvatar } from "./OrganizationAvatar"
import { OrganizationImageCropDialog } from "./OrganizationImageCropDialog"

export interface OrganizationImageSettingsCardProps {
  readonly organizationId: number
  readonly organizationName: string
  readonly imageUrl?: string | null
}

function resolveUploadErrorMessage(
  error: UploadOrganizationImageError
): string {
  switch (error.kind) {
    case "invalid_image_type":
      return m.org_settings_image_invalid_type()
    case "image_too_large":
      return m.org_settings_image_too_large()
    case "invalid_image_aspect_ratio":
      return m.org_settings_image_invalid_aspect_ratio()
    case "invalid_image_dimensions":
      return m.org_settings_image_invalid_dimensions()
    case "animated_image_not_supported":
      return m.org_settings_image_animated_not_supported()
    case "too_many_requests":
      return m.org_settings_image_rate_limited()
    case "forbidden":
      return m.org_settings_image_forbidden()
    default:
      return m.org_settings_image_error()
  }
}

function resolveRemoveErrorMessage(
  error: RemoveOrganizationImageError
): string {
  switch (error.kind) {
    case "too_many_requests":
      return m.org_settings_image_rate_limited()
    case "forbidden":
      return m.org_settings_image_forbidden()
    default:
      return m.org_settings_image_error()
  }
}

export function OrganizationImageSettingsCard({
  organizationId,
  organizationName,
  imageUrl,
}: OrganizationImageSettingsCardProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const uploadMutation = useUploadOrganizationImageMutation()
  const removeMutation = useRemoveOrganizationImageMutation()

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [cropDialogOpen, setCropDialogOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  )

  const hasImage = typeof imageUrl === "string" && imageUrl.trim() !== ""
  const isBusy = uploadMutation.isPending || removeMutation.isPending

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setErrorMessage(null)
    setSuccessMessage(null)

    const validation = validateOrganizationImageFile(file)
    if (!validation.ok) {
      setErrorMessage(resolveUploadErrorMessage(validation.error))
      return
    }

    setSelectedFile(validation.value)
    setCropDialogOpen(true)
  }

  const handleCropConfirm = async (croppedBlob: Blob, fileName: string) => {
    setErrorMessage(null)
    setSuccessMessage(null)

    const result = await uploadMutation.mutateAsync({
      organizationId,
      file: croppedBlob,
      fileName,
    })

    if (!result.ok) {
      setErrorMessage(resolveUploadErrorMessage(result.error))
      setCropDialogOpen(false)
      return
    }

    setCropDialogOpen(false)
    setSelectedFile(null)
    setSuccessMessage(m.org_settings_image_upload_success())
  }

  const handleRemove = async () => {
    setErrorMessage(null)
    setSuccessMessage(null)

    const result = await removeMutation.mutateAsync({ organizationId })
    if (!result.ok) {
      setErrorMessage(resolveRemoveErrorMessage(result.error))
      return
    }

    setSuccessMessage(m.org_settings_image_remove_success())
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          {m.org_settings_image_title()}
        </CardTitle>
        <CardDescription>{m.org_settings_image_description()}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {successMessage && (
          <div
            role="status"
            className="flex max-w-xl items-center gap-2 rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
          >
            <CheckIcon className="size-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="max-w-xl rounded-md bg-destructive/15 p-3 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <OrganizationAvatar
            name={organizationName}
            imageUrl={imageUrl}
            size="large"
            decorative
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={isBusy}
            onChange={handleFileChange}
            data-testid="organization-image-file-input"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadMutation.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <ImagePlusIcon className="size-4" aria-hidden="true" />
              )}
              <span>
                {uploadMutation.isPending
                  ? m.org_settings_image_uploading()
                  : hasImage
                    ? m.org_settings_image_replace_button()
                    : m.org_settings_image_upload_button()}
              </span>
            </Button>

            {hasImage && (
              <Button
                type="button"
                variant="destructive"
                disabled={isBusy}
                onClick={() => void handleRemove()}
              >
                {removeMutation.isPending ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <Trash2Icon className="size-4" aria-hidden="true" />
                )}
                <span>
                  {removeMutation.isPending
                    ? m.org_settings_image_removing()
                    : m.org_settings_image_remove_button()}
                </span>
              </Button>
            )}
          </div>
        </div>

        <OrganizationImageCropDialog
          file={selectedFile}
          open={cropDialogOpen}
          isSubmitting={uploadMutation.isPending}
          onOpenChange={(nextOpen) => {
            setCropDialogOpen(nextOpen)
            if (!nextOpen) {
              setSelectedFile(null)
            }
          }}
          onConfirm={(blob, name) => void handleCropConfirm(blob, name)}
        />
      </CardContent>
    </Card>
  )
}
