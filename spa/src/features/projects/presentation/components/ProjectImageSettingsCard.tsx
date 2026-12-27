import * as React from "react"
import { CheckIcon, ImagePlusIcon, Loader2Icon, Trash2Icon } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import type {
  RemoveProjectImageError,
  UploadProjectImageError,
} from "../../domain/errors/project-error"
import { validateProjectImageFile } from "../../domain/services/project-image-validation"
import {
  useRemoveProjectImageMutation,
  useUploadProjectImageMutation,
} from "../hooks/use-projects"
import { ProjectAvatar } from "./ProjectAvatar"
import { ProjectImageCropDialog } from "./ProjectImageCropDialog"

export interface ProjectImageSettingsCardProps {
  readonly organizationId: number
  readonly projectId: number
  readonly projectName: string
  readonly imageUrl?: string | null
}

function resolveUploadErrorMessage(error: UploadProjectImageError): string {
  switch (error.kind) {
    case "invalid_image_type":
      return m.project_settings_image_invalid_type()
    case "image_too_large":
      return m.project_settings_image_too_large()
    case "invalid_image_aspect_ratio":
      return m.project_settings_image_invalid_aspect_ratio()
    case "invalid_image_dimensions":
      return m.project_settings_image_invalid_dimensions()
    case "animated_image_not_supported":
      return m.project_settings_image_animated_not_supported()
    case "too_many_requests":
      return m.project_settings_image_rate_limited()
    case "forbidden":
      return m.project_settings_image_forbidden()
    default:
      return m.project_settings_image_error()
  }
}

function resolveRemoveErrorMessage(error: RemoveProjectImageError): string {
  switch (error.kind) {
    case "too_many_requests":
      return m.project_settings_image_rate_limited()
    case "forbidden":
      return m.project_settings_image_forbidden()
    default:
      return m.project_settings_image_error()
  }
}

export function ProjectImageSettingsCard({
  organizationId,
  projectId,
  projectName,
  imageUrl,
}: ProjectImageSettingsCardProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const dragDepthRef = React.useRef(0)
  const uploadMutation = useUploadProjectImageMutation()
  const removeMutation = useRemoveProjectImageMutation()

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [cropDialogOpen, setCropDialogOpen] = React.useState(false)
  const [isDragActive, setIsDragActive] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  )

  const hasImage = typeof imageUrl === "string" && imageUrl.trim() !== ""
  const isBusy = uploadMutation.isPending || removeMutation.isPending

  const processSelectedFile = (file: File) => {
    setErrorMessage(null)
    setSuccessMessage(null)

    const validation = validateProjectImageFile(file)
    if (!validation.ok) {
      setErrorMessage(resolveUploadErrorMessage(validation.error))
      return
    }

    setSelectedFile(validation.value)
    setCropDialogOpen(true)
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    processSelectedFile(file)
  }

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (isBusy) return

    dragDepthRef.current += 1
    setIsDragActive(true)
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (isBusy) return

    event.dataTransfer.dropEffect = "copy"
    if (!isDragActive) {
      setIsDragActive(true)
    }
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (isBusy) return

    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDragActive(false)
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = 0
    setIsDragActive(false)

    if (isBusy) return

    const file = event.dataTransfer.files?.[0]
    if (!file) return

    processSelectedFile(file)
  }

  const handleCropConfirm = async (croppedBlob: Blob, fileName: string) => {
    setErrorMessage(null)
    setSuccessMessage(null)

    const result = await uploadMutation.mutateAsync({
      projectId,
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
    setSuccessMessage(m.project_settings_image_upload_success())
  }

  const handleRemove = async () => {
    setErrorMessage(null)
    setSuccessMessage(null)

    const result = await removeMutation.mutateAsync({
      projectId,
      organizationId,
    })
    if (!result.ok) {
      setErrorMessage(resolveRemoveErrorMessage(result.error))
      return
    }

    setSuccessMessage(m.project_settings_image_remove_success())
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          {m.project_settings_image_title()}
        </CardTitle>
        <CardDescription>
          {m.project_settings_image_description()}
        </CardDescription>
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

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <ProjectAvatar
              name={projectName}
              imageUrl={imageUrl}
              size="large"
              decorative
            />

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
                    ? m.project_settings_image_removing()
                    : m.project_settings_image_remove_button()}
                </span>
              </Button>
            )}
          </div>

          <div
            data-testid="project-image-dropzone"
            data-drag-active={isDragActive ? "true" : undefined}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors",
              isDragActive
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 bg-muted/20",
              isBusy && "opacity-70"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={isBusy}
              onChange={handleFileChange}
              data-testid="project-image-file-input"
            />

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
                  ? m.project_settings_image_uploading()
                  : hasImage
                    ? m.project_settings_image_replace_button()
                    : m.project_settings_image_upload_button()}
              </span>
            </Button>

            <p className="text-sm text-muted-foreground">
              {m.project_settings_image_dropzone_description()}
            </p>
          </div>
        </div>

        <ProjectImageCropDialog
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
