import {
  FileArchiveIcon,
  FileBracesIcon,
  FileCodeIcon,
  FileDatabaseIcon,
  FileHeadphoneIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTerminalIcon,
  FileTextIcon,
  FileVideoCameraIcon,
  type LucideIcon,
} from "lucide-react"
import { cn } from "@/shared/lib/utils"
import {
  type AttachmentFileCategory,
  classifyAttachmentFile,
} from "../../../domain/services/issue-attachments"

export interface AttachmentFileIconProps {
  readonly filename: string
  readonly mimeType?: string | null
  readonly className?: string
}

const CATEGORY_ICON_MAP: Readonly<Record<AttachmentFileCategory, LucideIcon>> =
  {
    image: FileImageIcon,
    video: FileVideoCameraIcon,
    audio: FileHeadphoneIcon,
    archive: FileArchiveIcon,
    spreadsheet: FileSpreadsheetIcon,
    json: FileBracesIcon,
    code: FileCodeIcon,
    terminal: FileTerminalIcon,
    database: FileDatabaseIcon,
    document: FileTextIcon,
    generic: FileIcon,
  }

export function AttachmentFileIcon({
  filename,
  mimeType,
  className,
}: AttachmentFileIconProps) {
  const category = classifyAttachmentFile({ filename, mimeType })
  const Icon = CATEGORY_ICON_MAP[category]

  return (
    <Icon
      className={cn("size-4 shrink-0 text-muted-foreground", className)}
      data-file-category={category}
      aria-hidden="true"
    />
  )
}
