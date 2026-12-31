import { describe, expect, it, vi } from "vitest"

import clientMetadata from "../../../public/client-metadata.json"
import {
  CARD_REVIEW_COLLECTION,
  type CardReview,
  cardReviewRkey,
  CARDS_SCOPE,
  cardsSpaceRef,
  listCardReviews,
  putCardReview
} from "./cardReviewSpace"

const did = "did:plc:abcdefghijklmnopqrstuvwx"

const reply = (status: number, body: unknown) =>
  ({
    ok: status < 400,
    status,
    json: async () => body
  }) as Response

const review = (overrides: Partial<CardReview> = {}): CardReview => ({
  owner: "julien",
  repo: "notes",
  path: "_cards/a.md",
  level: 2,
  repeatDate: "2026-12-20T00:00:00.000Z",
  needsReview: false,
  updatedAt: "2026-12-18T10:00:00.000Z",
  ...overrides
})

describe("cardReviewSpace", () => {
  it("asks for the Cards scope in the hosted client metadata", () => {
    expect(clientMetadata.scope.split(" ")).toContain(CARDS_SCOPE)
  })

  it("keys a Card by the SHA-256 of its lowercased repo and its Path", async () => {
    const rkey = await cardReviewRkey(
      "Julien",
      "Notes",
      "_cards/théorème de Bayes.md"
    )
    expect(rkey).toBe(
      "0b6143aea39fb2537c533b60b8c90c1d86713d59d5f9e36477b7a554aaa00b12"
    )
    expect(rkey).toMatch(/^[0-9a-f]{64}$/)
    expect(
      await cardReviewRkey("julien", "notes", "_cards/théorème de Bayes.md")
    ).toBe(rkey)
    expect(
      await cardReviewRkey("julien", "notes", "_cards/Théorème de Bayes.md")
    ).not.toBe(rkey)
  })

  it("lists every page and keeps only the repo's Cards", async () => {
    const fetchHandler = vi
      .fn()
      .mockResolvedValueOnce(
        reply(200, {
          records: [
            { rkey: "a", value: review({ owner: "Julien", repo: "Notes" }) },
            { rkey: "b", value: review({ repo: "other" }) }
          ],
          cursor: "next"
        })
      )
      .mockResolvedValueOnce(
        reply(200, {
          records: [
            { rkey: "c", value: review({ path: "_cards/b.md", level: 4 }) },
            { rkey: "d", value: { owner: "julien", repo: "notes" } },
            { rkey: "e", value: review({ level: "high" as unknown as number }) }
          ]
        })
      )
      .mockResolvedValueOnce(reply(200, { records: [] }))

    const reviews = await listCardReviews(
      { did, fetchHandler },
      "julien",
      "notes"
    )

    expect(reviews.map((r) => [r.path, r.level])).toEqual([
      ["_cards/a.md", 2],
      ["_cards/b.md", 4]
    ])
    const url = new URL(fetchHandler.mock.calls[0][0], "https://pds.test")
    expect(url.pathname).toBe("/xrpc/com.atproto.space.listRecords")
    expect(url.searchParams.get("space")).toBe(cardsSpaceRef(did))
    expect(url.searchParams.get("repo")).toBe(did)
    expect(url.searchParams.get("collection")).toBe(CARD_REVIEW_COLLECTION)
    expect(url.searchParams.get("limit")).toBe("1000")
    expect(
      new URL(
        fetchHandler.mock.calls[1][0],
        "https://pds.test"
      ).searchParams.get("cursor")
    ).toBe("next")
  })

  it("reads a space never created as no reviews", async () => {
    const fetchHandler = vi.fn(async () =>
      reply(400, { error: "SpaceNotFound" })
    )
    expect(
      await listCardReviews({ did, fetchHandler }, "julien", "notes")
    ).toEqual([])
  })

  it("creates the personal space on the first write, then retries", async () => {
    const fetchHandler = vi
      .fn()
      .mockResolvedValueOnce(reply(400, { error: "SpaceNotFound" }))
      .mockResolvedValueOnce(reply(400, { error: "SpaceAlreadyExists" }))
      .mockResolvedValueOnce(reply(200, { uri: "x", cid: "y" }))

    await putCardReview({ did, fetchHandler }, review())

    const [put, create, retry] = fetchHandler.mock.calls
    expect(put[0]).toBe("/xrpc/com.atproto.space.putRecord")
    expect(create[0]).toBe("/xrpc/com.atproto.space.createSpace")
    expect(JSON.parse(create[1].body)).toEqual({
      spaceType: "space.remanso.cards",
      skey: "self",
      policy: { $type: "com.atproto.personalspace.policy" }
    })
    expect(JSON.parse(retry[1].body)).toEqual({
      space: cardsSpaceRef(did),
      repo: did,
      collection: CARD_REVIEW_COLLECTION,
      rkey: await cardReviewRkey("julien", "notes", "_cards/a.md"),
      record: { $type: CARD_REVIEW_COLLECTION, ...review() }
    })
  })

  it("surfaces a refused write", async () => {
    const fetchHandler = vi.fn(async () =>
      reply(403, { error: "InsufficientScope", message: "Missing scope" })
    )
    await expect(
      putCardReview({ did, fetchHandler }, review())
    ).rejects.toThrow("Missing scope")
  })
})
