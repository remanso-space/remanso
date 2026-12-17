import { afterEach, describe, expect, it, vi } from "vitest"

import {
  hasRecordings,
  notesFeedUrl,
  pororocaFindUrl,
  recordingsFeedUrl
} from "./authorFeeds"

const did = "did:plc:abcdefghijklmnopqrstuvwx"

describe("authorFeeds", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("points at the API's Atom and RSS feeds for a DID", () => {
    expect(notesFeedUrl(did)).toBe(
      "https://api.remanso.space/did:plc:abcdefghijklmnopqrstuvwx/notes.atom"
    )
    expect(recordingsFeedUrl(did)).toBe(
      "https://api.remanso.space/did:plc:abcdefghijklmnopqrstuvwx/recordings.rss"
    )
  })

  it("hands the feed to Pororoca's Find screen, encoded", () => {
    const url = new URL(pororocaFindUrl(notesFeedUrl(did)))
    expect(url.origin + url.pathname).toBe(
      "https://pororoca.remanso.space/find"
    )
    expect(url.searchParams.get("url")).toBe(notesFeedUrl(did))
  })

  it("knows when an author has recordings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ recordings: [{ rkey: "r" }] })
      }))
    )
    expect(await hasRecordings(did)).toBe(true)
  })

  it("treats an empty page or a failure as no recordings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ recordings: [] }) }))
    )
    expect(await hasRecordings(did)).toBe(false)

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline")
      })
    )
    expect(await hasRecordings(did)).toBe(false)
  })
})
