import { m } from "@/paraglide/messages"
import { SquareImageCropDialog } from "@/shared/ui"

export interface OrganizationImageCropDialogProps {
  readonly file: File | null
  readonly open: boolean
  readonly isSubmitting?: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onConfirm: (croppedBlob: Blob, fileName: string) => void
}

export function OrganizationImageCropDialog({
  file,
  open,
  isSubmitting = false,
  onOpenChange,
  onConfirm,
}: OrganizationImageCropDialogProps) {
  return (
    <SquareImageCropDialog
      file={file}
      open={open}
      isSubmitting={isSubmitting}
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      title={m.org_settings_image_crop_title()}
      description={m.org_settings_image_crop_description()}
      zoomLabel={m.org_settings_image_crop_zoom_label()}
      cancelLabel={m.org_settings_image_crop_cancel()}
      confirmLabel={m.org_settings_image_crop_apply()}
      invalidImageLabel={m.org_settings_image_invalid_type()}
      exportFileName="organization-image.webp"
      zoomInputId="org-image-crop-zoom"
    />
  )
}
