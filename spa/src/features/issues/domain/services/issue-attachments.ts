import { err, ok, type Result } from "@/shared/result"
import {
  createIssueValidationError,
  type IssueError,
} from "../errors/issue-error"

export const MAX_ATTACHMENT_SIZE_BYTES = 20 * 1024 * 1024

export interface AttachmentFileDescriptor {
  readonly name: string
  readonly size: number
}

export function validateAttachmentFile(
  file: AttachmentFileDescriptor
): Result<void, IssueError> {
  if (file.name.trim().length === 0) {
    return err(
      createIssueValidationError(
        [
          {
            propertyPath: "file",
            message: "Attachment file name is required.",
            code: "FILE_NAME_REQUIRED",
          },
        ],
        "Attachment file name is required."
      )
    )
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return err(
      createIssueValidationError(
        [
          {
            propertyPath: "file",
            message: "Attachment file cannot be empty.",
            code: "FILE_EMPTY",
          },
        ],
        "Attachment file cannot be empty."
      )
    )
  }

  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return err(
      createIssueValidationError(
        [
          {
            propertyPath: "file",
            message: "Attachment file exceeds the maximum size of 20 MB.",
            code: "FILE_TOO_LARGE",
          },
        ],
        "Attachment file exceeds the maximum size of 20 MB."
      )
    )
  }

  return ok(undefined)
}

export function extractAttachmentFilename(path: string): string {
  const normalized = path.trim()
  if (normalized.length === 0) {
    return "attachment"
  }

  const segments = normalized.split("/").filter((segment) => segment.length > 0)
  return segments[segments.length - 1] ?? "attachment"
}

export type AttachmentFileCategory =
  | "image"
  | "video"
  | "audio"
  | "archive"
  | "spreadsheet"
  | "json"
  | "code"
  | "terminal"
  | "database"
  | "document"
  | "generic"

export interface AttachmentClassificationInput {
  readonly filename: string
  readonly mimeType?: string | null
}

const CODE_SPECIAL_FILENAMES = new Set<string>([
  "dockerfile",
  "makefile",
  "caddyfile",
  "jenkinsfile",
  "vagrantfile",
  "gemfile",
  "rakefile",
  "procfile",
  ".env",
  ".gitignore",
  ".dockerignore",
  ".editorconfig",
  ".eslintrc",
  ".prettierrc",
])

const EXTENSION_CATEGORY_GROUPS: ReadonlyArray<
  readonly [AttachmentFileCategory, readonly string[]]
> = [
  [
    "image",
    [
      "png",
      "jpg",
      "jpeg",
      "gif",
      "webp",
      "svg",
      "bmp",
      "ico",
      "avif",
      "heic",
      "heif",
      "tif",
      "tiff",
      "psd",
      "ai",
      "eps",
    ],
  ],
  [
    "video",
    ["mp4", "mov", "webm", "avi", "mkv", "wmv", "flv", "m4v", "ogv", "3gp"],
  ],
  [
    "audio",
    [
      "mp3",
      "wav",
      "ogg",
      "flac",
      "aac",
      "m4a",
      "wma",
      "opus",
      "aiff",
      "mid",
      "midi",
    ],
  ],
  [
    "archive",
    [
      "zip",
      "tar",
      "gz",
      "tgz",
      "bz2",
      "xz",
      "7z",
      "rar",
      "zst",
      "lz4",
      "cab",
      "iso",
      "dmg",
      "deb",
      "rpm",
      "dockerbuild",
    ],
  ],
  ["spreadsheet", ["csv", "tsv", "xls", "xlsx", "ods", "numbers"]],
  ["json", ["json", "jsonc", "json5", "jsonl", "ndjson", "geojson"]],
  ["terminal", ["sh", "bash", "zsh", "fish", "ps1", "bat", "cmd", "ksh"]],
  ["database", ["sql", "sqlite", "sqlite3", "db", "mdb", "accdb", "parquet"]],
  [
    "code",
    [
      "js",
      "mjs",
      "cjs",
      "jsx",
      "ts",
      "mts",
      "cts",
      "tsx",
      "php",
      "py",
      "rb",
      "go",
      "rs",
      "java",
      "kt",
      "kts",
      "scala",
      "c",
      "h",
      "cpp",
      "hpp",
      "cc",
      "cs",
      "swift",
      "dart",
      "html",
      "htm",
      "css",
      "scss",
      "sass",
      "less",
      "xml",
      "xsl",
      "yaml",
      "yml",
      "toml",
      "ini",
      "cfg",
      "conf",
      "env",
      "graphql",
      "gql",
      "vue",
      "svelte",
      "astro",
      "twig",
      "gradle",
      "tf",
      "hcl",
      "lua",
      "r",
      "pl",
      "ex",
      "exs",
      "erl",
      "zig",
      "nix",
      "diff",
      "patch",
    ],
  ],
  [
    "document",
    [
      "pdf",
      "txt",
      "md",
      "mdx",
      "markdown",
      "log",
      "rtf",
      "doc",
      "docx",
      "odt",
      "pages",
      "ppt",
      "pptx",
      "odp",
      "tex",
      "rst",
      "adoc",
      "epub",
    ],
  ],
]

const EXTENSION_TO_CATEGORY: ReadonlyMap<string, AttachmentFileCategory> =
  new Map(
    EXTENSION_CATEGORY_GROUPS.flatMap(([category, extensions]) =>
      extensions.map((ext) => [ext, category] as const)
    )
  )

const MIME_TO_CATEGORY: Readonly<Record<string, AttachmentFileCategory>> = {
  "application/json": "json",
  "application/ld+json": "json",
  "application/geo+json": "json",
  "text/csv": "spreadsheet",
  "text/tab-separated-values": "spreadsheet",
  "application/vnd.ms-excel": "spreadsheet",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "spreadsheet",
  "application/vnd.oasis.opendocument.spreadsheet": "spreadsheet",
  "application/zip": "archive",
  "application/x-tar": "archive",
  "application/gzip": "archive",
  "application/x-gzip": "archive",
  "application/x-7z-compressed": "archive",
  "application/vnd.rar": "archive",
  "application/x-rar-compressed": "archive",
  "application/x-bzip2": "archive",
  "application/x-xz": "archive",
  "application/x-sh": "terminal",
  "text/x-shellscript": "terminal",
  "application/sql": "database",
  "application/x-sqlite3": "database",
  "application/vnd.sqlite3": "database",
  "text/javascript": "code",
  "application/javascript": "code",
  "application/typescript": "code",
  "text/html": "code",
  "text/css": "code",
  "application/xml": "code",
  "text/xml": "code",
  "application/x-httpd-php": "code",
  "text/x-python": "code",
  "application/x-yaml": "code",
  "text/yaml": "code",
  "application/pdf": "document",
  "application/msword": "document",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "document",
  "application/vnd.oasis.opendocument.text": "document",
  "application/rtf": "document",
  "application/vnd.ms-powerpoint": "document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "document",
  "application/vnd.oasis.opendocument.presentation": "document",
}

function classifyByFilename(filename: string): AttachmentFileCategory | null {
  const trimmed = filename.trim()
  if (trimmed.length === 0) {
    return null
  }

  const basename = trimmed.split(/[\\/]/).pop() ?? trimmed
  const normalizedBase = basename.toLowerCase()
  const baseWithoutCounter = normalizedBase.replace(/\s+\(\d+\)$/, "")

  if (
    CODE_SPECIAL_FILENAMES.has(baseWithoutCounter) ||
    baseWithoutCounter.startsWith(".env.")
  ) {
    return "code"
  }

  const lastDotIndex = normalizedBase.lastIndexOf(".")
  if (lastDotIndex > 0 && lastDotIndex < normalizedBase.length - 1) {
    const extension = normalizedBase.slice(lastDotIndex + 1)
    const category = EXTENSION_TO_CATEGORY.get(extension)
    if (category) {
      return category
    }
  }

  return null
}

function classifyByMimeType(
  mimeType: string | null | undefined
): AttachmentFileCategory | null {
  if (!mimeType) {
    return null
  }

  const normalized = mimeType.split(";")[0]?.trim().toLowerCase() ?? ""
  if (normalized.length === 0) {
    return null
  }

  const exactMatch = MIME_TO_CATEGORY[normalized]
  if (exactMatch) {
    return exactMatch
  }

  if (normalized.endsWith("+json")) {
    return "json"
  }
  if (normalized.startsWith("image/")) {
    return "image"
  }
  if (normalized.startsWith("video/")) {
    return "video"
  }
  if (normalized.startsWith("audio/")) {
    return "audio"
  }
  if (normalized.startsWith("text/")) {
    return "document"
  }

  return null
}

export function classifyAttachmentFile(
  attachment: AttachmentClassificationInput
): AttachmentFileCategory {
  return (
    classifyByFilename(attachment.filename) ??
    classifyByMimeType(attachment.mimeType) ??
    "generic"
  )
}
