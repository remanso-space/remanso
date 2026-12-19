const fold = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

const isWordStart = (text: string, at: number) =>
  at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])

const isSubsequence = (text: string, word: string) => {
  let from = 0
  for (const char of word) {
    const at = text.indexOf(char, from)
    if (at === -1) return false
    from = at + 1
  }
  return true
}

const scoreIn = (text: string, word: string): number | null => {
  const contiguous = text.indexOf(word)
  if (contiguous !== -1) {
    for (let at = contiguous; at !== -1; at = text.indexOf(word, at + 1)) {
      if (isWordStart(text, at)) return 3
    }
    return 2
  }
  return isSubsequence(text, word) ? 1 : null
}

const scoreWord = (filename: string, path: string, word: string) => {
  const inFilename = scoreIn(filename, word)
  if (inFilename !== null) return 10 + inFilename
  return scoreIn(path, word)
}

export const searchNotes = (
  paths: string[],
  query: string,
  limit = 20
): string[] => {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []

  const scored: { path: string; score: number }[] = []
  for (const path of paths) {
    if (!/\.md$/i.test(path)) continue
    const folded = fold(path.replace(/\.md$/i, ""))
    const filename = folded.slice(folded.lastIndexOf("/") + 1)

    let score = 0
    for (const word of words) {
      const wordScore = scoreWord(filename, folded, word)
      if (wordScore === null) {
        score = -1
        break
      }
      score += wordScore
    }
    if (score >= 0) scored.push({ path, score })
  }

  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.path.length - b.path.length ||
        a.path.localeCompare(b.path)
    )
    .slice(0, limit)
    .map(({ path }) => path)
}
