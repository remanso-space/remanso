import { beforeEach, describe, expect, it, vi } from "vitest"

import { getAuthorProfile, getAuthorProfiles } from "./getAuthorProfile"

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

describe("getAuthorProfiles", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  it("asks for 25 authors per request and keeps the ones answered", async () => {
    const dids = Array.from({ length: 30 }, (_, i) => `did:plc:batch${i}`)
    fetchMock.mockImplementation(async (url: URL) => ({
      ok: true,
      json: async () => ({
        profiles: url.searchParams
          .getAll("actors")
          .filter((did) => did !== "did:plc:batch3")
          .map((did) => ({ did, displayName: `Name ${did}` }))
      })
    }))

    const profiles = await getAuthorProfiles(dids)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(
      (fetchMock.mock.calls[0][0] as URL).searchParams.getAll("actors")
    ).toHaveLength(25)
    expect(profiles.size).toBe(29)
    expect(profiles.get("did:plc:batch0")?.displayName).toBe(
      "Name did:plc:batch0"
    )
    expect(profiles.has("did:plc:batch3")).toBe(false)
  })

  it("reuses profiles it already has", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ profiles: [{ did: "did:plc:seen" }] })
    })
    await getAuthorProfiles(["did:plc:seen"])
    await getAuthorProfiles(["did:plc:seen"])

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("survives a failed batch", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    expect((await getAuthorProfiles(["did:plc:down"])).size).toBe(0)
  })
})
