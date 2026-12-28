import { m } from "@/paraglide/messages"
import { SquareImageCropDialog } from "@/shared/ui"

export interface ProjectImageCropDialogProps {
  readonly file: File | null
  readonly open: boolean
  readonly isSubmitting?: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onConfirm: (croppedBlob: Blob, fileName: string) => void
}

export function ProjectImageCropDialog({
  file,
  open,
  isSubmitting = false,
  onOpenChange,
  onConfirm,
}: ProjectImageCropDialogProps) {
  return (
    <SquareImageCropDialog
      file={file}
      open={open}
      isSubmitting={isSubmitting}
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      title={m.project_settings_image_crop_title()}
      description={m.project_settings_image_crop_description()}
      zoomLabel={m.project_settings_image_crop_zoom_label()}
      cancelLabel={m.project_settings_image_crop_cancel()}
      confirmLabel={m.project_settings_image_crop_apply()}
      invalidImageLabel={m.project_settings_image_invalid_type()}
      exportFileName="project-image.webp"
      zoomInputId="project-image-crop-zoom"
    />
  )
}
