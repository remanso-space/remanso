const API = "https://api.remanso.space"
const POROROCA_FIND = "https://pororoca.remanso.space/find"

export const notesFeedUrl = (did: string) => `${API}/${did}/notes.atom`

export const recordingsFeedUrl = (did: string) =>
  `${API}/${did}/recordings.rss`

/** Pororoca's Find screen, with the feed already in its box. */
export const pororocaFindUrl = (feedUrl: string) => {
  const url = new URL(POROROCA_FIND)
  url.searchParams.set("url", feedUrl)
  return url.toString()
}

/** Whether the author has published at least one recording; false when unsure. */
export const hasRecordings = async (did: string): Promise<boolean> => {
  try {
    const response = await fetch(`${API}/${did}/recordings?limit=1`)
    if (!response.ok) return false
    const page: { recordings?: unknown[] } = await response.json()
    return (page.recordings?.length ?? 0) > 0
  } catch {
    return false
  }
}
