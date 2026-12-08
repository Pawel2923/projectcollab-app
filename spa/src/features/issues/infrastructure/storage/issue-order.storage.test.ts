import { describe, expect, it } from "vitest"
import {
  clearProjectIssueOrder,
  loadProjectIssueOrder,
  saveProjectIssueOrder,
} from "./issue-order.storage"

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
  }
}

describe("issue-order.storage", () => {
  it("saves, loads, and clears deduplicated positive integer issue IDs per project", () => {
    const storage = createMemoryStorage()

    saveProjectIssueOrder(11, [3, 1, 2, 1], storage)
    saveProjectIssueOrder(12, [9, 8], storage)

    expect(loadProjectIssueOrder(11, storage)).toEqual([3, 1, 2])
    expect(loadProjectIssueOrder(12, storage)).toEqual([9, 8])
    expect(loadProjectIssueOrder(99, storage)).toEqual([])

    clearProjectIssueOrder(11, storage)
    expect(loadProjectIssueOrder(11, storage)).toEqual([])
    expect(loadProjectIssueOrder(12, storage)).toEqual([9, 8])
  })

  it("returns empty array when stored JSON is malformed or contains invalid values", () => {
    const storage = createMemoryStorage()
    storage.setItem("pc_issue_list_order_11", "not-json")
    expect(loadProjectIssueOrder(11, storage)).toEqual([])

    storage.setItem(
      "pc_issue_list_order_11",
      JSON.stringify([2, "x", -1, 0, 3])
    )
    expect(loadProjectIssueOrder(11, storage)).toEqual([2, 3])
  })
})
