import { beforeEach, describe, expect, it, vi } from "vitest"

import { getAuthorProfile } from "./getAuthorProfile"

describe("getAuthorProfile", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  it("reads the name, avatar and bio from the appview", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        displayName: " Jean ",
        avatar: "https://cdn.example/a.jpg",
        description: "",
        banner: "https://cdn.example/b.jpg"
      })
    })

    expect(await getAuthorProfile("did:plc:jean")).toEqual({
      displayName: "Jean",
      avatar: "https://cdn.example/a.jpg",
      description: undefined,
      banner: "https://cdn.example/b.jpg"
    })
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=did%3Aplc%3Ajean"
    )
  })

  it("asks the appview once per author", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) })
    await getAuthorProfile("did:plc:once")
    await getAuthorProfile("did:plc:once")

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("answers empty when the appview doesn't know the author", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 400 })
    expect(await getAuthorProfile("did:plc:none")).toEqual({})
  })

  it("answers empty when the appview can't be reached", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    expect(await getAuthorProfile("did:plc:offline")).toEqual({})
  })
})
