import {
  call,
  createPersonalSpace,
  isSpaceNotFound,
  type SpaceSession
} from "@/modules/atproto/service/space"

/** Lexicons in remanso-jetstream: lexicons/space/remanso/cards.json and cardReview.json. */
export const CARDS_SPACE_TYPE = "space.remanso.cards"
export const CARD_REVIEW_COLLECTION = "space.remanso.cardReview"
export const CARDS_SKEY = "self"
export const CARDS_SCOPE = `space:${CARDS_SPACE_TYPE}?collection=${CARD_REVIEW_COLLECTION}&manage=create`

export interface CardReview {
  owner: string
  repo: string
  /** The Card's Path in the repo, e.g. `_cards/bayes-01.md`. */
  path: string
  level: number
  repeatDate: string
  needsReview: boolean
  updatedAt: string
}

export const cardsSpaceRef = (did: string) =>
  `at:space/${did}/${CARDS_SPACE_TYPE}/${CARDS_SKEY}`

/** Paths hold `/`, spaces and accents, which record keys forbid: hash them instead. */
export const cardReviewRkey = async (
  owner: string,
  repo: string,
  path: string
): Promise<string> => {
  const key = `${owner.toLowerCase()}/${repo.toLowerCase()}/${path}`
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key)
  )
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

const asCardReview = (value: unknown): CardReview | null => {
  if (typeof value !== "object" || value === null) return null
  const { owner, repo, path, level, repeatDate, needsReview, updatedAt } =
    value as Record<string, unknown>
  if (
    typeof owner !== "string" ||
    typeof repo !== "string" ||
    typeof path !== "string" ||
    typeof level !== "number" ||
    typeof repeatDate !== "string" ||
    typeof needsReview !== "boolean" ||
    typeof updatedAt !== "string"
  ) {
    return null
  }
  return { owner, repo, path, level, repeatDate, needsReview, updatedAt }
}

/** The reviews of one repo's Cards. `[]` before the space exists. */
export const listCardReviews = async (
  session: SpaceSession,
  owner: string,
  repo: string
): Promise<CardReview[]> => {
  const reviews: CardReview[] = []
  let cursor: string | undefined
  try {
    do {
      const page = (await call(session, "com.atproto.space.listRecords", {
        query: {
          space: cardsSpaceRef(session.did),
          repo: session.did,
          collection: CARD_REVIEW_COLLECTION,
          limit: "1000",
          ...(cursor ? { cursor } : {})
        }
      })) as {
        records?: { rkey: string; value?: unknown }[]
        cursor?: string
      }
      for (const record of page.records ?? []) {
        const review = asCardReview(record.value)
        if (
          review &&
          review.owner.toLowerCase() === owner.toLowerCase() &&
          review.repo.toLowerCase() === repo.toLowerCase()
        ) {
          reviews.push(review)
        }
      }
      cursor = page.records?.length ? page.cursor : undefined
    } while (cursor)
  } catch (e) {
    if (isSpaceNotFound(e)) return []
    throw e
  }
  return reviews
}

export const putCardReview = async (
  session: SpaceSession,
  review: CardReview
): Promise<void> => {
  const rkey = await cardReviewRkey(review.owner, review.repo, review.path)
  const put = () =>
    call(session, "com.atproto.space.putRecord", {
      body: {
        space: cardsSpaceRef(session.did),
        repo: session.did,
        collection: CARD_REVIEW_COLLECTION,
        rkey,
        record: {
          $type: CARD_REVIEW_COLLECTION,
          owner: review.owner,
          repo: review.repo,
          path: review.path,
          level: review.level,
          repeatDate: review.repeatDate,
          needsReview: review.needsReview,
          updatedAt: review.updatedAt
        }
      }
    })
  try {
    await put()
  } catch (e) {
    if (!isSpaceNotFound(e)) throw e
    await createPersonalSpace(session, CARDS_SPACE_TYPE, CARDS_SKEY)
    await put()
  }
}
