import { beforeEach, describe, expect, it, vi } from "vitest"

import { data } from "@/data/data"

import { saveSession } from "./atprotoSession"

const store = new Map<string, Record<string, unknown>>()
let inFlight = 0
let maxInFlight = 0

vi.mock("@/data/data", () => ({
  data: {
    get: vi.fn(async (id: string) => store.get(id) ?? null),
    update: vi.fn(async (model: Record<string, unknown>) => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 5))
      store.set(model._id as string, model)
      inFlight--
      return true
    }),
    remove: vi.fn()
  }
}))

describe("saveSession", () => {
  beforeEach(() => {
    store.clear()
    inFlight = 0
    maxInFlight = 0
    vi.mocked(data.update).mockClear()
  })

  it("never writes the session twice at the same time", async () => {
    await Promise.all([
      saveSession("did:plc:a", "alice.test"),
      saveSession("did:plc:a", "alice.test"),
      saveSession("did:plc:b", "bob.test")
    ])

    expect(maxInFlight).toBe(1)
    expect(store.get("AtprotoSession-current")).toMatchObject({
      did: "did:plc:b",
      handle: "bob.test"
    })
  })

  it("skips the write when the stored session is identical", async () => {
    await Promise.all([
      saveSession("did:plc:a", "alice.test"),
      saveSession("did:plc:a", "alice.test")
    ])

    expect(data.update).toHaveBeenCalledTimes(1)
  })
})
