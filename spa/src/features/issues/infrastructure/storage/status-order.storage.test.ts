import { describe, expect, it } from "vitest"
import {
  loadProjectStatusOrder,
  saveProjectStatusOrder,
} from "./status-order.storage"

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

describe("status-order.storage", () => {
  it("saves and loads deduplicated positive integer status IDs per project", () => {
    const storage = createMemoryStorage()

    saveProjectStatusOrder(11, [3, 1, 2, 1], storage)
    saveProjectStatusOrder(12, [9, 8], storage)

    expect(loadProjectStatusOrder(11, storage)).toEqual([3, 1, 2])
    expect(loadProjectStatusOrder(12, storage)).toEqual([9, 8])
    expect(loadProjectStatusOrder(99, storage)).toEqual([])
  })

  it("returns empty array when stored JSON is malformed or contains invalid values", () => {
    const storage = createMemoryStorage()
    storage.setItem("pc_kanban_status_order_11", "not-json")
    expect(loadProjectStatusOrder(11, storage)).toEqual([])

    storage.setItem(
      "pc_kanban_status_order_11",
      JSON.stringify([2, "x", -1, 0, 3])
    )
    expect(loadProjectStatusOrder(11, storage)).toEqual([2, 3])
  })
})
