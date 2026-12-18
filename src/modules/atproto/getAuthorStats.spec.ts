import { beforeEach, describe, expect, it, vi } from "vitest"

import { describeStats, getAuthorStats } from "./getAuthorStats"

describe("getAuthorStats", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  it("reads the count and first date", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ notes: 3, firstPublishedAt: "2025-03-02T00:00:00Z" })
    })

    expect(await getAuthorStats("did:plc:a")).toEqual({
      notes: 3,
      firstPublishedAt: "2025-03-02T00:00:00Z"
    })
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.remanso.space/did:plc:a/stats"
    )
  })

  it("answers null when the API fails", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 })
    expect(await getAuthorStats("did:plc:a")).toBeNull()
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    expect(await getAuthorStats("did:plc:a")).toBeNull()
  })
})

describe("describeStats", () => {
  it("counts notes and names the first month", () => {
    expect(
      describeStats(
        { notes: 42, firstPublishedAt: "2025-03-31T23:00:00Z" },
        "en-GB"
      )
    ).toBe("42 notes, writing since March 2025")
  })

  it("says note for one", () => {
    expect(describeStats({ notes: 1, firstPublishedAt: null })).toBe("1 note")
  })
})
