import { flushPromises } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"

vi.mock("@/modules/atproto/service/getFollows", () => ({
  getFollows: vi.fn()
}))

import { getFollows } from "@/modules/atproto/service/getFollows"

import { useFollows } from "./useFollows.hook"

describe("useFollows", () => {
  beforeEach(() => {
    vi.mocked(getFollows).mockReset()
  })

  it("is loaded once the follows answer, even when there are none", async () => {
    vi.mocked(getFollows).mockResolvedValue(new Set())
    const { follows, loaded, error } = useFollows(ref("did:plc:me"))

    expect(loaded.value).toBe(false)
    await flushPromises()

    expect(loaded.value).toBe(true)
    expect(error.value).toBeNull()
    expect(follows.value.size).toBe(0)
  })

  it("records a failure and recovers on reload", async () => {
    vi.mocked(getFollows).mockRejectedValueOnce(new Error("offline"))
    vi.mocked(getFollows).mockResolvedValueOnce(new Set(["did:plc:a"]))
    const { follows, loaded, error, reload } = useFollows(ref("did:plc:me"))
    await flushPromises()

    expect(error.value).toBeInstanceOf(Error)
    expect(loaded.value).toBe(false)

    await reload()

    expect(error.value).toBeNull()
    expect(loaded.value).toBe(true)
    expect(follows.value.has("did:plc:a")).toBe(true)
  })
})
