import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthors: vi.fn(async () => new Map())
}))

import { useFollowingNoteList } from "./useFollowingNoteList.hook"

const note = { did: "did:plc:a", rkey: "1", title: "A" }

const okResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as Response

const setup = () =>
  useFollowingNoteList(ref(new Set(["did:plc:a"])), ref(false))

describe("useFollowingNoteList", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("sets error, clears isLoading and stops loading more when fetch rejects", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"))
    const list = setup()

    await list.onLoadMore()

    expect(list.error.value).toBeInstanceOf(Error)
    expect(list.isLoading.value).toBe(false)
    expect(list.canLoadMore.value).toBe(false)
    expect(list.hasLoaded.value).toBe(false)
  })

  it("treats a non-ok response as a failure", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({})
    } as Response)
    const list = setup()

    await list.onLoadMore()

    expect(list.error.value).toBeInstanceOf(Error)
    expect(list.isLoading.value).toBe(false)
    expect(list.canLoadMore.value).toBe(false)
  })

  it("recovers on retry after a failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    fetchMock.mockResolvedValueOnce(okResponse({ notes: [note], cursor: "c" }))
    const list = setup()

    await list.onLoadMore()
    await list.retry()

    expect(list.error.value).toBeNull()
    expect(list.notes.value).toHaveLength(1)
    expect(list.canLoadMore.value).toBe(true)
  })

  it("sets hasLoaded after the first successful page", async () => {
    fetchMock.mockResolvedValue(okResponse({ notes: [] }))
    const list = setup()

    await list.onLoadMore()

    expect(list.hasLoaded.value).toBe(true)
    expect(list.error.value).toBeNull()
  })

  it("asks for the feed in publication order", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ notes: [] })
    } as Response)
    const list = setup()

    await list.onLoadMore()

    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toMatchObject({
      dids: ["did:plc:a"],
      sort: "publishedAt",
      order: "desc"
    })
  })
})
