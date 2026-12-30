import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthor: vi.fn(async () => ({
    handle: "apoena.dev",
    pds: "https://pds.example.com"
  }))
}))

import {
  cleanPublication,
  fetchPublication,
  PUBLICATION_COLLECTION,
  savePublication
} from "./publication"

const did = "did:plc:abcdefghijklmnopqrstuvwx"

describe("publication", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("drops empty fields and empty feeds", () => {
    expect(
      cleanPublication({
        notes: { title: "  Carnets ", description: "   " },
        recordings: { title: "", description: "" }
      })
    ).toEqual({ notes: { title: "Carnets" } })
  })

  it("keeps the podcast category set in Studio", () => {
    expect(
      cleanPublication({
        recordings: {
          title: "",
          description: "",
          category: "Society & Culture"
        }
      })
    ).toEqual({ recordings: { category: "Society & Culture" } })
  })

  it("reads the record from the author's PDS", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ value: { notes: { title: "Carnets" } } })
    }))
    vi.stubGlobal("fetch", fetchMock)

    expect(await fetchPublication(did)).toEqual({
      notes: { title: "Carnets" }
    })
    const url = new URL(String((fetchMock.mock.calls[0] as unknown[])[0]))
    expect(url.origin).toBe("https://pds.example.com")
    expect(url.searchParams.get("collection")).toBe(PUBLICATION_COLLECTION)
    expect(url.searchParams.get("rkey")).toBe("self")
  })

  it("treats a record never written as no titles", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 400, json: async () => ({}) }))
    )
    expect(await fetchPublication(did)).toEqual({})
  })

  it("writes the cleaned record at rkey self", async () => {
    const fetchHandler = vi.fn(async () => ({ ok: true }) as Response)
    await savePublication(
      { did, fetchHandler },
      { recordings: { title: " Voix ", description: "" } }
    )

    const [path, init] = fetchHandler.mock.calls[0] as unknown as [
      string,
      RequestInit
    ]
    expect(path).toBe("/xrpc/com.atproto.repo.putRecord")
    const body = JSON.parse(String(init.body))
    expect(body).toMatchObject({
      repo: did,
      collection: PUBLICATION_COLLECTION,
      rkey: "self",
      record: {
        $type: PUBLICATION_COLLECTION,
        recordings: { title: "Voix" }
      }
    })
    expect(body.record.notes).toBeUndefined()
    expect(body.record.updatedAt).toMatch(/^\d{4}-/)
  })

  it("surfaces the PDS's error message", async () => {
    const fetchHandler = vi.fn(
      async () =>
        ({
          ok: false,
          status: 401,
          json: async () => ({ message: "Token expired" })
        }) as Response
    )
    await expect(savePublication({ did, fetchHandler }, {})).rejects.toThrow(
      "Token expired"
    )
  })
})
