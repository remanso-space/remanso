export interface AuthorStats {
  notes: number
  firstPublishedAt: string | null
}

/** How many notes the author lists, and when the first one came out. Null when the API can't say. */
export const getAuthorStats = async (
  did: string
): Promise<AuthorStats | null> => {
  try {
    const response = await fetch(
      new URL(`/${did}/stats`, "https://api.remanso.space")
    )
    if (!response.ok) return null
    const body = (await response.json()) as Partial<AuthorStats>
    if (typeof body.notes !== "number") return null
    return {
      notes: body.notes,
      firstPublishedAt:
        typeof body.firstPublishedAt === "string" ? body.firstPublishedAt : null
    }
  } catch {
    return null
  }
}

/** "42 notes, writing since March 2025". */
export const describeStats = (
  { notes, firstPublishedAt }: AuthorStats,
  locale?: string
): string => {
  const count = `${notes} ${notes === 1 ? "note" : "notes"}`
  if (!firstPublishedAt) return count
  const since = new Date(firstPublishedAt)
  if (Number.isNaN(since.getTime())) return count
  const month = since.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  })
  return `${count}, writing since ${month}`
}
