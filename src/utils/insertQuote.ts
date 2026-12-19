import { FRONTMATTER } from "@/utils/frontmatter"
import { insertBlockAt } from "@/utils/insertBlockAt"

export type QuoteBlockInput = { text: string; page?: string; thought?: string }

export type QuoteAdd = {
  block: string
  chapterIndex: number | null
  passage: string
}

export type FicheChapter = { title: string; level: number; line: number }

export const formatQuoteBlock = ({
  text,
  page,
  thought
}: QuoteBlockInput): string => {
  const quote = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .map((line) => (line ? `> ${line}` : ">"))

  const trimmedPage = page?.trim()
  if (trimmedPage) quote.push(`> — p. ${trimmedPage}`)

  const trimmedThought = thought?.trim()
  const block = quote.join("\n")
  return trimmedThought ? `${block}\n\n${trimmedThought}` : block
}

const HEADING = /^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/
const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/

const foldAccents = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

const isReferencesLine = (line: string) => {
  const bare = foldAccents(line)
    .replace(/^#+/, "")
    .replaceAll("*", "")
    .trim()
    .replace(/:$/, "")
    .trim()
  return bare === "reference" || bare === "references"
}

type Line = { text: string; offset: number; inFence: boolean }

const bodyLines = (content: string): Line[] => {
  const bodyStart = content.match(FRONTMATTER)?.[0].length ?? 0
  const lines: Line[] = []
  let fence: string | null = null
  let offset = bodyStart

  for (const raw of content.slice(bodyStart).split("\n")) {
    const text = raw.replace(/\r$/, "")
    const marker = text.match(FENCE)?.[1]
    const opensOrCloses =
      marker &&
      (fence === null ||
        (marker[0] === fence[0] && marker.length >= fence.length))

    lines.push({ text, offset, inFence: fence !== null || !!opensOrCloses })
    if (opensOrCloses) fence = fence === null ? marker : null
    offset += raw.length + 1
  }

  return lines
}

const referencesIndex = (lines: Line[]): number | null => {
  let found: number | null = null
  lines.forEach((line, i) => {
    if (line.inFence || line.text.trimEnd() !== "---") return
    const next = lines.slice(i + 1).find((l) => l.text.trim() !== "")
    if (next && !next.inFence && isReferencesLine(next.text)) found = i
  })
  return found
}

const analyse = (content: string) => {
  const lines = bodyLines(content)
  const refs = referencesIndex(lines)
  const end = refs ?? lines.length

  const headings: (FicheChapter & { offset: number })[] = []
  for (let i = 0; i < end; i++) {
    const line = lines[i]
    if (line.inFence) continue
    const match = line.text.match(HEADING)
    if (!match) continue
    headings.push({
      title: match[2],
      level: match[1].length,
      line: content.slice(0, line.offset).split("\n").length - 1,
      offset: line.offset
    })
  }

  return {
    headings,
    referencesOffset: refs === null ? null : lines[refs].offset
  }
}

export const fichePlacement = (
  content: string
): { chapters: FicheChapter[]; defaultChapter: number | null } => {
  const chapters = analyse(content).headings.map(({ title, level, line }) => ({
    title,
    level,
    line
  }))
  return {
    chapters,
    defaultChapter: chapters.length ? chapters.length - 1 : null
  }
}

export const insertQuote = (
  content: string,
  block: string,
  chapterIndex: number | null
): string => {
  const { headings, referencesOffset } = analyse(content)
  const chapter = chapterIndex === null ? undefined : headings[chapterIndex]

  if (!chapter) return insertBlockAt(content, referencesOffset, block)

  const nextSection = headings
    .slice((chapterIndex ?? 0) + 1)
    .find((h) => h.level <= chapter.level)

  return insertBlockAt(content, nextSection?.offset ?? referencesOffset, block)
}
