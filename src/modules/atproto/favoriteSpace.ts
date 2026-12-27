/** Lexicons in remanso-jetstream: lexicons/space/remanso/favorites.json and favoriteRepo.json. */
export const FAVORITES_SPACE_TYPE = "space.remanso.favorites"
export const FAVORITE_REPO_COLLECTION = "space.remanso.favoriteRepo"
export const FAVORITES_SKEY = "self"
export const FAVORITES_SCOPE = `space:${FAVORITES_SPACE_TYPE}?collection=${FAVORITE_REPO_COLLECTION}&manage=create`

/** Whether a granted OAuth scope lets the app read and write the favorites space. */
export const hasFavoritesScope = (scope: string): boolean =>
  scope
    .split(" ")
    .some(
      (value) =>
        value === `space:${FAVORITES_SPACE_TYPE}` ||
        value.startsWith(`space:${FAVORITES_SPACE_TYPE}?`)
    )

export interface RemoteFavorite {
  repoId: string
  name: string
  owner?: string
  isPrivate: boolean
  isFavorite: boolean
  updatedAt: string
}

export interface SpaceSession {
  did: string
  fetchHandler: (path: `/${string}`, init?: RequestInit) => Promise<Response>
}

export class SpaceError extends Error {
  constructor(
    readonly status: number,
    readonly error: string | undefined,
    message: string
  ) {
    super(message)
  }
}

export const favoritesSpaceRef = (did: string) =>
  `at:space/${did}/${FAVORITES_SPACE_TYPE}/${FAVORITES_SKEY}`

const call = async (
  session: SpaceSession,
  method: string,
  init?: { query?: Record<string, string>; body?: unknown }
): Promise<unknown> => {
  const params = new URLSearchParams(init?.query)
  const path: `/${string}` = `/xrpc/${method}${params.size ? `?${params}` : ""}`
  const response = await session.fetchHandler(
    path,
    init?.body === undefined
      ? { method: "GET" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(init.body)
        }
  )
  const json = (await response.json().catch(() => ({}))) as {
    error?: string
    message?: string
  }
  if (!response.ok) {
    throw new SpaceError(
      response.status,
      json.error,
      json.message ?? json.error ?? `HTTP ${response.status}`
    )
  }
  return json
}

const isSpaceNotFound = (e: unknown) =>
  e instanceof SpaceError && e.error === "SpaceNotFound"

const asRemoteFavorite = (
  rkey: string,
  value: unknown
): RemoteFavorite | null => {
  if (typeof value !== "object" || value === null) return null
  const { name, owner, isPrivate, isFavorite, updatedAt } = value as Record<
    string,
    unknown
  >
  if (typeof name !== "string" || typeof updatedAt !== "string") return null
  return {
    repoId: rkey,
    name,
    ...(typeof owner === "string" && owner ? { owner } : {}),
    isPrivate: isPrivate === true,
    isFavorite: isFavorite === true,
    updatedAt
  }
}

/** Every favorite in the user's space, unstarred ones included. `[]` before the space exists. */
export const listRemoteFavorites = async (
  session: SpaceSession
): Promise<RemoteFavorite[]> => {
  const favorites: RemoteFavorite[] = []
  let cursor: string | undefined
  try {
    do {
      const page = (await call(session, "com.atproto.space.listRecords", {
        query: {
          space: favoritesSpaceRef(session.did),
          repo: session.did,
          collection: FAVORITE_REPO_COLLECTION,
          limit: "1000",
          ...(cursor ? { cursor } : {})
        }
      })) as {
        records?: { rkey: string; value?: unknown }[]
        cursor?: string
      }
      for (const record of page.records ?? []) {
        const favorite = asRemoteFavorite(record.rkey, record.value)
        if (favorite) favorites.push(favorite)
      }
      cursor = page.records?.length ? page.cursor : undefined
    } while (cursor)
  } catch (e) {
    if (isSpaceNotFound(e)) return []
    throw e
  }
  return favorites
}

const createFavoritesSpace = async (session: SpaceSession) => {
  try {
    await call(session, "com.atproto.space.createSpace", {
      body: {
        spaceType: FAVORITES_SPACE_TYPE,
        skey: FAVORITES_SKEY,
        policy: { $type: "com.atproto.personalspace.policy" }
      }
    })
  } catch (e) {
    if (e instanceof SpaceError && e.error === "SpaceAlreadyExists") return
    throw e
  }
}

/** Unstarring writes `isFavorite: false` rather than deleting, so the newer answer wins on every device. */
export const putRemoteFavorite = async (
  session: SpaceSession,
  favorite: RemoteFavorite
): Promise<void> => {
  const put = () =>
    call(session, "com.atproto.space.putRecord", {
      body: {
        space: favoritesSpaceRef(session.did),
        repo: session.did,
        collection: FAVORITE_REPO_COLLECTION,
        rkey: favorite.repoId,
        record: {
          $type: FAVORITE_REPO_COLLECTION,
          name: favorite.name,
          ...(favorite.owner ? { owner: favorite.owner } : {}),
          isPrivate: favorite.isPrivate,
          isFavorite: favorite.isFavorite,
          updatedAt: favorite.updatedAt
        }
      }
    })
  try {
    await put()
  } catch (e) {
    if (!isSpaceNotFound(e)) throw e
    await createFavoritesSpace(session)
    await put()
  }
}

export interface FavoriteMerge {
  /** Newer on the space: write these locally. */
  toLocal: RemoteFavorite[]
  /** Newer here, or never synced: write these to the space. */
  toRemote: RemoteFavorite[]
}

/** Per repo, the latest `updatedAt` wins. A local favorite without a date loses to any remote one. */
export const mergeFavorites = (
  local: RemoteFavorite[],
  remote: RemoteFavorite[]
): FavoriteMerge => {
  const remoteById = new Map(remote.map((f) => [f.repoId, f]))
  const localById = new Map(local.map((f) => [f.repoId, f]))
  const toLocal: RemoteFavorite[] = []
  const toRemote: RemoteFavorite[] = []

  for (const favorite of local) {
    const other = remoteById.get(favorite.repoId)
    if (!other || favorite.updatedAt > other.updatedAt) {
      toRemote.push(favorite)
    }
  }
  for (const favorite of remote) {
    const other = localById.get(favorite.repoId)
    if (!other || favorite.updatedAt > other.updatedAt) {
      toLocal.push(favorite)
    }
  }
  return { toLocal, toRemote }
}
