import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthors: vi.fn(async () => new Map())
}))

import { usePublicNoteList } from "./usePublicNoteList.hook"

const note = { did: "did:plc:a", rkey: "1", title: "A" }

const okResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as Response

describe("usePublicNoteList", () => {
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
    const list = usePublicNoteList()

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
    const list = usePublicNoteList()

    await list.onLoadMore()

    expect(list.error.value).toBeInstanceOf(Error)
    expect(list.isLoading.value).toBe(false)
    expect(list.canLoadMore.value).toBe(false)
  })

  it("recovers on retry after a failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    fetchMock.mockResolvedValueOnce(okResponse({ notes: [note], cursor: "c" }))
    const list = usePublicNoteList()

    await list.onLoadMore()
    await list.retry()

    expect(list.error.value).toBeNull()
    expect(list.notes.value).toHaveLength(1)
    expect(list.canLoadMore.value).toBe(true)
  })

  it("sets hasLoaded after the first successful page", async () => {
    fetchMock.mockResolvedValue(okResponse({ notes: [], cursor: undefined }))
    const list = usePublicNoteList()

    expect(list.hasLoaded.value).toBe(false)
    await list.onLoadMore()

    expect(list.hasLoaded.value).toBe(true)
    expect(list.error.value).toBeNull()
  })

  it("lists by publication date and pages on with the cursor it was given", async () => {
    fetchMock.mockResolvedValueOnce(
      okResponse({ notes: [note], cursor: "2026-08-07T00:00:00.000Z|r" })
    )
    fetchMock.mockResolvedValueOnce(okResponse({ notes: [] }))
    const list = usePublicNoteList()

    await list.onLoadMore()
    await list.onLoadMore()

    const [first, second] = fetchMock.mock.calls.map(([url]) => new URL(url))
    expect(first.pathname).toBe("/notes")
    expect(first.searchParams.get("sort")).toBe("publishedAt")
    expect(first.searchParams.get("order")).toBe("desc")
    expect(second.searchParams.get("cursor")).toBe("2026-08-07T00:00:00.000Z|r")
    expect(second.searchParams.get("sort")).toBe("publishedAt")
  })
})
