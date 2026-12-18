export interface AuthorProfile {
  displayName?: string
  avatar?: string
  description?: string
  banner?: string
}

const cache = new Map<string, AuthorProfile>()

const asText = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined

/**
 * The author's public Bluesky profile. `{}` when the appview doesn't know them
 * (an ATProto account that never used Bluesky) or can't be reached: the page
 * then falls back to the handle alone.
 */
export const getAuthorProfile = async (did: string): Promise<AuthorProfile> => {
  const cached = cache.get(did)
  if (cached) return cached

  try {
    const url = new URL(
      "https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile"
    )
    url.searchParams.set("actor", did)
    const response = await fetch(url)
    if (!response.ok) return {}
    const body = (await response.json()) as Record<string, unknown>
    const profile: AuthorProfile = {
      displayName: asText(body.displayName),
      avatar: asText(body.avatar),
      description: asText(body.description),
      banner: asText(body.banner)
    }
    cache.set(did, profile)
    return profile
  } catch {
    return {}
  }
}
