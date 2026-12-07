const STATUS_ORDER_STORAGE_PREFIX = "pc_kanban_status_order_"

function getStorageKey(projectId: number): string {
  return `${STATUS_ORDER_STORAGE_PREFIX}${projectId}`
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) {
    return storage
  }
  if (typeof window === "undefined") {
    return null
  }
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function normalizeStatusIds(raw: unknown): readonly number[] {
  if (!Array.isArray(raw)) {
    return []
  }

  const unique: number[] = []
  const seen = new Set<number>()
  for (const entry of raw) {
    if (
      typeof entry === "number" &&
      Number.isInteger(entry) &&
      entry > 0 &&
      !seen.has(entry)
    ) {
      unique.push(entry)
      seen.add(entry)
    }
  }

  return unique
}

export function loadProjectStatusOrder(
  projectId: number,
  storage?: Storage
): readonly number[] {
  const resolved = resolveStorage(storage)
  if (!resolved) {
    return []
  }

  try {
    const raw = resolved.getItem(getStorageKey(projectId))
    if (!raw) {
      return []
    }
    return normalizeStatusIds(JSON.parse(raw) as unknown)
  } catch {
    return []
  }
}

export function saveProjectStatusOrder(
  projectId: number,
  statusIds: readonly number[],
  storage?: Storage
): void {
  const resolved = resolveStorage(storage)
  if (!resolved) {
    return
  }

  const normalized = normalizeStatusIds(statusIds)
  try {
    resolved.setItem(getStorageKey(projectId), JSON.stringify(normalized))
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}
