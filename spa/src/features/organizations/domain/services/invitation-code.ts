import type { OrganizationInvitationPreview } from "../models/organization-invitation"

export function extractAndNormalizeInvitationCode(rawInput: string): string {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return ""
  }

  let candidate = trimmed

  if (candidate.includes("/")) {
    const queryIndex = candidate.indexOf("?")
    if (queryIndex !== -1) {
      const queryPart = candidate.slice(queryIndex + 1)
      const params = new URLSearchParams(queryPart)
      const codeParam = params.get("code")
      if (codeParam && codeParam.trim().length > 0) {
        candidate = codeParam.trim()
      } else {
        candidate = candidate.slice(0, queryIndex)
      }
    }

    if (candidate.includes("/")) {
      const withoutHash = candidate.split("#")[0] ?? candidate
      const segments = withoutHash
        .split("/")
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0)
      const lastSegment = segments[segments.length - 1]
      if (lastSegment) {
        try {
          candidate = decodeURIComponent(lastSegment)
        } catch {
          candidate = lastSegment
        }
      }
    }
  }

  return candidate.replace(/[\s-]+/g, "").toUpperCase()
}

export function formatInvitationCodeDisplay(code: string): string {
  const normalized = extractAndNormalizeInvitationCode(code)
  if (normalized.length !== 12) {
    return normalized
  }

  return `${normalized.slice(0, 4)}-${normalized.slice(4, 8)}-${normalized.slice(8, 12)}`
}

export function getOrganizationJoinPath(code: string): string {
  const normalized = extractAndNormalizeInvitationCode(code)
  return `/organizations/join/${encodeURIComponent(normalized)}`
}

export function buildOrganizationInvitationUrl(
  code: string,
  origin: string,
  baseUrl: string = "/"
): string {
  const normalizedOrigin = origin.replace(/\/+$/, "")
  const normalizedBase = baseUrl.replace(/\/+$/, "")
  const joinPath = getOrganizationJoinPath(code)

  if (!normalizedBase) {
    return `${normalizedOrigin}${joinPath}`
  }

  const prefixedPath = joinPath.startsWith(`${normalizedBase}/`)
    ? joinPath
    : `${normalizedBase}${joinPath}`

  return `${normalizedOrigin}${prefixedPath}`
}

export function isInvitationJoinable(
  preview: OrganizationInvitationPreview
): boolean {
  return (
    preview.status === "valid" && !preview.alreadyMember && !preview.isBlocked
  )
}
