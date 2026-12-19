const STORAGE_KEY = "remanso.quoteTargets"
const MAX_PER_REPO = 10

type QuoteTarget = { user: string; repo: string; path: string; at: string }

export type QuoteTargetNote = Omit<QuoteTarget, "at">

const isQuoteTarget = (value: unknown): value is QuoteTarget => {
  if (!value || typeof value !== "object") return false
  const { user, repo, path, at } = value as Record<string, unknown>
  return [user, repo, path, at].every((field) => typeof field === "string")
}

const readTargets = (): QuoteTarget[] => {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]"
    )
    return Array.isArray(parsed) ? parsed.filter(isQuoteTarget) : []
  } catch {
    return []
  }
}

const sameRepo = (target: QuoteTarget, user: string, repo: string) =>
  target.user === user && target.repo === repo

export const recordQuoteTarget = ({ user, repo, path }: QuoteTargetNote) => {
  const others = readTargets().filter(
    (t) => !(sameRepo(t, user, repo) && t.path === path)
  )
  const next = [{ user, repo, path, at: new Date().toISOString() }, ...others]

  let kept = 0
  const capped = next.filter(
    (t) => !sameRepo(t, user, repo) || ++kept <= MAX_PER_REPO
  )

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(capped))
  } catch (error) {
    console.warn(error)
  }
}

export const recentQuoteTargets = (user: string, repo: string): string[] =>
  readTargets()
    .filter((t) => sameRepo(t, user, repo))
    .map((t) => t.path)

export const latestQuoteTarget = (): QuoteTargetNote | null => {
  const latest = readTargets()[0]
  return latest
    ? { user: latest.user, repo: latest.repo, path: latest.path }
    : null
}
