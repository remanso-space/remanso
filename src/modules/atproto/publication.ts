import { getAuthor } from "@/modules/atproto/getAuthor"

/** Lexicon in remanso-jetstream: lexicons/space/remanso/publication.json. */
export const PUBLICATION_COLLECTION = "space.remanso.publication"
export const MAX_TITLE = 100
export const MAX_DESCRIPTION = 300

export interface FeedPresentation {
  title?: string
  description?: string
  /** The recordings feed's podcast category, picked in Remanso Studio; kept as read. */
  category?: string
}

export interface Publication {
  notes?: FeedPresentation
  recordings?: FeedPresentation
}

interface WritableSession {
  did: string
  fetchHandler: (path: `/${string}`, init?: RequestInit) => Promise<Response>
}

const asText = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined

const cleanFeed = (feed: unknown): FeedPresentation | undefined => {
  if (typeof feed !== "object" || feed === null) return undefined
  const { title, description, category } = feed as Record<string, unknown>
  const clean = {
    title: asText(title),
    description: asText(description),
    category: asText(category)
  }
  if (!clean.title) delete clean.title
  if (!clean.description) delete clean.description
  if (!clean.category) delete clean.category
  return Object.keys(clean).length ? clean : undefined
}

/** Trimmed, with empty fields and empty feeds left out, so the feed uses its default for them. */
export const cleanPublication = (publication: Publication): Publication => {
  const notes = cleanFeed(publication.notes)
  const recordings = cleanFeed(publication.recordings)
  return { ...(notes ? { notes } : {}), ...(recordings ? { recordings } : {}) }
}

/** The author's record, read from their PDS. `{}` when they never wrote one. */
export const fetchPublication = async (did: string): Promise<Publication> => {
  const author = await getAuthor(did)
  if (!author) throw new Error("Couldn't find this author's server")

  const url = new URL("/xrpc/com.atproto.repo.getRecord", author.pds)
  url.searchParams.set("repo", did)
  url.searchParams.set("collection", PUBLICATION_COLLECTION)
  url.searchParams.set("rkey", "self")

  const response = await fetch(url)
  // A record that was never written answers 400 RecordNotFound.
  if (response.status === 400) return {}
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { value } = (await response.json()) as { value?: Publication }
  return cleanPublication(value ?? {})
}

export const savePublication = async (
  session: WritableSession,
  publication: Publication
): Promise<void> => {
  const response = await session.fetchHandler(
    "/xrpc/com.atproto.repo.putRecord",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repo: session.did,
        collection: PUBLICATION_COLLECTION,
        rkey: "self",
        record: {
          $type: PUBLICATION_COLLECTION,
          ...cleanPublication(publication),
          updatedAt: new Date().toISOString()
        }
      })
    }
  )
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      message?: string
    }
    throw new Error(body.message ?? `HTTP ${response.status}`)
  }
}
