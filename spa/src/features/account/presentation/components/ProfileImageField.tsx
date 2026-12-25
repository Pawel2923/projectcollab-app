import * as React from "react"
import { ImagePlusIcon, Trash2Icon } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import { AppAvatar, Button, Label, SquareImageCropDialog } from "@/shared/ui"
import type { UploadProfileImageError } from "../../domain/errors/profile-image-error"
import { validateProfileImageFile } from "../../domain/services/profile-image-validation"

export interface ProfileImageFieldProps {
  readonly initials: string
  readonly displayName: string
  readonly imageUrl?: string | null
  readonly disabled?: boolean
  readonly errorMessage?: string | null
  readonly onErrorChange?: (message: string | null) => void
  readonly onStageUpload: (croppedBlob: Blob, fileName: string) => void
  readonly onStageRemove: () => void
}

export function resolveProfileImageErrorMessage(
  error: UploadProfileImageError
): string {
  switch (error.kind) {
    case "invalid_image_type":
      return m.account_profile_image_invalid_type()
    case "image_too_large":
      return m.account_profile_image_too_large()
    case "invalid_image_aspect_ratio":
      return m.account_profile_image_invalid_aspect_ratio()
    case "invalid_image_dimensions":
      return m.account_profile_image_invalid_dimensions()
    case "animated_image_not_supported":
      return m.account_profile_image_animated_not_supported()
    case "too_many_requests":
      return m.account_profile_image_rate_limited()
    default:
      return m.account_profile_image_error()
  }
}

export function ProfileImageField({
  initials,
  displayName,
  imageUrl,
  disabled = false,
  errorMessage,
  onErrorChange,
  onStageUpload,
  onStageRemove,
}: ProfileImageFieldProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const dragDepthRef = React.useRef(0)

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [cropDialogOpen, setCropDialogOpen] = React.useState(false)
  const [isDragActive, setIsDragActive] = React.useState(false)
  const [localError, setLocalError] = React.useState<string | null>(null)

  const hasImage = typeof imageUrl === "string" && imageUrl.trim() !== ""
  const displayedError = errorMessage ?? localError

  const reportError = (message: string | null) => {
    setLocalError(message)
    onErrorChange?.(message)
  }

  const processSelectedFile = (file: File) => {
    reportError(null)

    const validation = validateProfileImageFile(file)
    if (!validation.ok) {
      reportError(resolveProfileImageErrorMessage(validation.error))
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
    if (disabled) return

    dragDepthRef.current += 1
    setIsDragActive(true)
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (disabled) return

    event.dataTransfer.dropEffect = "copy"
    if (!isDragActive) {
      setIsDragActive(true)
    }
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (disabled) return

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

    if (disabled) return

    const file = event.dataTransfer.files?.[0]
    if (!file) return

    processSelectedFile(file)
  }

  const handleCropConfirm = (croppedBlob: Blob, fileName: string) => {
    reportError(null)
    setCropDialogOpen(false)
    setSelectedFile(null)
    onStageUpload(croppedBlob, fileName)
  }

  const handleRemoveClick = () => {
    reportError(null)
    onStageRemove()
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="profile-image-file-input">
          {m.account_profile_image_label()}
        </Label>
        <p className="text-sm text-muted-foreground">
          {m.account_profile_image_description()}
        </p>
      </div>

      {displayedError && (
        <div
          role="alert"
          className="max-w-xl rounded-md bg-destructive/15 p-3 text-sm text-destructive"
        >
          {displayedError}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <AppAvatar
            initials={initials}
            src={hasImage ? imageUrl : null}
            size="large"
            ariaLabel={displayName}
          />

          {hasImage && (
            <Button
              type="button"
              variant="destructive"
              disabled={disabled}
              onClick={handleRemoveClick}
            >
              <Trash2Icon className="size-4" aria-hidden="true" />
              <span>{m.account_profile_image_remove_button()}</span>
            </Button>
          )}
        </div>

        <div
          data-testid="profile-image-dropzone"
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
            disabled && "opacity-70"
          )}
        >
          <input
            id="profile-image-file-input"
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={disabled}
            onChange={handleFileChange}
            data-testid="profile-image-file-input"
          />

          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlusIcon className="size-4" aria-hidden="true" />
            <span>
              {hasImage
                ? m.account_profile_image_replace_button()
                : m.account_profile_image_upload_button()}
            </span>
          </Button>

          <p className="text-sm text-muted-foreground">
            {m.account_profile_image_dropzone_description()}
          </p>
        </div>
      </div>

      <SquareImageCropDialog
        file={selectedFile}
        open={cropDialogOpen}
        onOpenChange={(nextOpen) => {
          setCropDialogOpen(nextOpen)
          if (!nextOpen) {
            setSelectedFile(null)
          }
        }}
        onConfirm={handleCropConfirm}
        title={m.account_profile_image_crop_title()}
        description={m.account_profile_image_crop_description()}
        zoomLabel={m.account_profile_image_crop_zoom_label()}
        cancelLabel={m.account_profile_image_crop_cancel()}
        confirmLabel={m.account_profile_image_crop_apply()}
        invalidImageLabel={m.account_profile_image_invalid_type()}
        exportFileName="profile-image.webp"
        zoomInputId="profile-image-crop-zoom"
      />
    </div>
  )
}
