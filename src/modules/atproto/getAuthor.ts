import { createFetch, createSchema } from "@better-fetch/fetch"
import * as v from "valibot"

// `did` comes back from Slingshot on every lookup; optional only because
// callers and tests build Authors by hand from a DID they already hold.
export type Author = { handle: string; pds: string; did?: string }

const correspondanceCache = new Map<string, Author>()

const schema = createSchema(
  {
    "/xrpc/blue.microcosm.identity.resolveMiniDoc": {
      output: v.object({
        did: v.string(),
        handle: v.string(),
        pds: v.string(),
        signing_key: v.string()
      }),
      query: v.object({
        identifier: v.string()
      })
    }
  },
  { strict: true }
)

const microcosmSlingshot = createFetch({
  baseURL: "https://slingshot.microcosm.blue",
  // plugins: [logger()],
  schema
})

export const getAuthor = async (did: string): Promise<Author | null> => {
  if (correspondanceCache.has(did)) {
    return correspondanceCache.get(did) as Author
  }

  try {
    const { data: author } = await microcosmSlingshot(
      "/xrpc/blue.microcosm.identity.resolveMiniDoc",
      { query: { identifier: did } }
    )

    if (!author) {
      return null
    }

    correspondanceCache.set(did, author)

    return author
  } catch (e) {
    console.warn(e)

    return null
  }
}

export const getAuthors = async (dids: Set<string>) => {
  const correspondance = await Promise.all(
    [...dids].map(async (did) => {
      if (correspondanceCache.has(did)) {
        return [did, correspondanceCache.get(did)] as [string, Author | null]
      }

      const { data: author } = await microcosmSlingshot(
        "/xrpc/blue.microcosm.identity.resolveMiniDoc",
        { query: { identifier: did } }
      )

      if (!author) {
        return [did, null] as [string, Author | null]
      }

      correspondanceCache.set(did, author)

      return [did, author] as [string, Author | null]
    })
  )

  return new Map(correspondance)
}
