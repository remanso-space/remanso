export interface AuthorProfile {
  displayName?: string
  avatar?: string
  description?: string
  banner?: string
}

const APPVIEW = "https://public.api.bsky.app/xrpc"
// app.bsky.actor.getProfiles takes at most 25 actors per call.
const BATCH = 25

const cache = new Map<string, AuthorProfile>()

const asText = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined

const toProfile = (body: Record<string, unknown>): AuthorProfile => ({
  displayName: asText(body.displayName),
  avatar: asText(body.avatar),
  description: asText(body.description),
  banner: asText(body.banner)
})

/**
 * The author's public Bluesky profile. `{}` when the appview doesn't know them
 * (an ATProto account that never used Bluesky) or can't be reached: the page
 * then falls back to the handle alone.
 */
export const getAuthorProfile = async (did: string): Promise<AuthorProfile> => {
  const cached = cache.get(did)
  if (cached) return cached

  try {
    const url = new URL(`${APPVIEW}/app.bsky.actor.getProfile`)
    url.searchParams.set("actor", did)
    const response = await fetch(url)
    if (!response.ok) return {}
    const profile = toProfile(
      (await response.json()) as Record<string, unknown>
    )
    cache.set(did, profile)
    return profile
  } catch {
    return {}
  }
}

/** Profiles of many authors, 25 per request. Authors the appview doesn't answer for are left out. */
export const getAuthorProfiles = async (
  dids: Iterable<string>
): Promise<Map<string, AuthorProfile>> => {
  const result = new Map<string, AuthorProfile>()
  const missing: string[] = []
  for (const did of new Set(dids)) {
    const cached = cache.get(did)
    if (cached) result.set(did, cached)
    else missing.push(did)
  }

  for (let i = 0; i < missing.length; i += BATCH) {
    const url = new URL(`${APPVIEW}/app.bsky.actor.getProfiles`)
    for (const did of missing.slice(i, i + BATCH)) {
      url.searchParams.append("actors", did)
    }
    try {
      const response = await fetch(url)
      if (!response.ok) continue
      const { profiles } = (await response.json()) as {
        profiles?: Record<string, unknown>[]
      }
      for (const body of profiles ?? []) {
        if (typeof body.did !== "string") continue
        const profile = toProfile(body)
        cache.set(body.did, profile)
        result.set(body.did, profile)
      }
    } catch {
      // One failed batch leaves its authors with their handle alone.
    }
  }
  return result
}
