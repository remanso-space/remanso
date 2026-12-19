import { describe, expect, it } from "vitest"

import { fichePlacement, formatQuoteBlock, insertQuote } from "./insertQuote"

const FICHE = `---
title: Le Capital au XXIe siècle
---

# Le Capital au XXIe siècle

## Chapitre 1

Notes du chapitre 1.

## Chapitre 2

Notes du chapitre 2.

## Chapitre 3

Notes du chapitre 3.

---

## Références

- Piketty, 2013
`

const BLOCK = "> Une citation."

describe("formatQuoteBlock", () => {
  it("prefixes every line of the passage", () => {
    expect(formatQuoteBlock({ text: "ligne un\nligne deux" })).toBe(
      "> ligne un\n> ligne deux"
    )
  })

  it("adds the page and the thought", () => {
    expect(
      formatQuoteBlock({ text: "Passage.", page: "42", thought: "Je pense." })
    ).toBe("> Passage.\n> — p. 42\n\nJe pense.")
  })

  it("omits an empty page and an empty thought", () => {
    expect(
      formatQuoteBlock({ text: "Passage.", page: " ", thought: "\n" })
    ).toBe("> Passage.")
  })

  it("trims the passage and keeps blank lines inside the quote", () => {
    expect(formatQuoteBlock({ text: "  un\n\ndeux  \n" })).toBe(
      "> un\n>\n> deux"
    )
  })
})

describe("fichePlacement", () => {
  it("lists the chapters before the references block, defaulting to the last", () => {
    const { chapters, defaultChapter } = fichePlacement(FICHE)

    expect(chapters.map((c) => c.title)).toEqual([
      "Le Capital au XXIe siècle",
      "Chapitre 1",
      "Chapitre 2",
      "Chapitre 3"
    ])
    expect(chapters[1].level).toBe(2)
    expect(defaultChapter).toBe(3)
  })

  it("has no chapters and no default without headings", () => {
    expect(fichePlacement("Just text.\n")).toEqual({
      chapters: [],
      defaultChapter: null
    })
  })

  it("ignores headings inside fenced code blocks", () => {
    const content = "## Real\n\n```md\n## Fake\n```\n"
    expect(fichePlacement(content).chapters.map((c) => c.title)).toEqual([
      "Real"
    ])
  })
})

describe("insertQuote", () => {
  it("lands at the end of chapter 2, before chapter 3", () => {
    const result = insertQuote(FICHE, BLOCK, 2)

    expect(result).toContain(
      "Notes du chapitre 2.\n\n> Une citation.\n\n## Chapitre 3"
    )
  })

  it("lands at the end of the last chapter, before the references block", () => {
    const result = insertQuote(FICHE, BLOCK, 3)

    expect(result).toContain(
      "Notes du chapitre 3.\n\n> Une citation.\n\n---\n\n## Références"
    )
  })

  it("recognises a bold References: line", () => {
    const content = "## Ch\n\nText.\n\n---\n\n**References:**\n\n- A\n"

    expect(insertQuote(content, BLOCK, 0)).toBe(
      "## Ch\n\nText.\n\n> Une citation.\n\n---\n\n**References:**\n\n- A\n"
    )
  })

  it.each(["References", "références", "# REFERENCE :", "Référence"])(
    "recognises %s as the references line",
    (line) => {
      const content = `## Ch\n\nText.\n\n---\n${line}\n- A\n`

      expect(insertQuote(content, BLOCK, 0)).toContain(
        `Text.\n\n> Une citation.\n\n---\n${line}`
      )
    }
  )

  it("ignores a --- section break that is not followed by references", () => {
    const content = [
      "## Ch 1",
      "",
      "Un.",
      "",
      "---",
      "",
      "Deux.",
      "",
      "---",
      "",
      "## Références",
      "",
      "- A",
      ""
    ].join("\n")

    expect(insertQuote(content, BLOCK, 0)).toContain(
      "Deux.\n\n> Une citation.\n\n---\n\n## Références"
    )
  })

  it("does not take a --- inside a code block for the references block", () => {
    const content = "## Ch\n\n```\n---\nReferences\n```\n\nText.\n"

    expect(insertQuote(content, BLOCK, 0)).toBe(
      "## Ch\n\n```\n---\nReferences\n```\n\nText.\n\n> Une citation.\n"
    )
  })

  it("appends at the end of the document without a references block", () => {
    const content = "## Ch 1\n\nUn.\n\n## Ch 2\n\nDeux.\n\n\n"

    expect(insertQuote(content, BLOCK, 1)).toBe(
      "## Ch 1\n\nUn.\n\n## Ch 2\n\nDeux.\n\n> Une citation.\n"
    )
  })

  it("goes just before the references block without headings", () => {
    const content = "Notes.\n\n---\n\nRéférences\n\n- A\n"

    expect(insertQuote(content, BLOCK, null)).toBe(
      "Notes.\n\n> Une citation.\n\n---\n\nRéférences\n\n- A\n"
    )
  })

  it("keeps a nested ### inside its ## chapter", () => {
    const content = [
      "## Ch 1",
      "",
      "Un.",
      "",
      "### Détail",
      "",
      "Sous-partie.",
      "",
      "## Ch 2",
      "",
      "Deux.",
      ""
    ].join("\n")

    expect(insertQuote(content, BLOCK, 0)).toContain(
      "Sous-partie.\n\n> Une citation.\n\n## Ch 2"
    )
  })

  it("never produces three blank lines in a row", () => {
    const content = "## Ch\n\nText.   \n\n\n\n---\n\n## References\n"
    const result = insertQuote(content, BLOCK, 0)

    expect(result).not.toMatch(/\n\n\n/)
    expect(result).toContain("Text.\n\n> Une citation.\n\n---")
  })

  it("keeps the frontmatter untouched", () => {
    const result = insertQuote(FICHE, BLOCK, 0)

    expect(
      result.startsWith("---\ntitle: Le Capital au XXIe siècle\n---\n")
    ).toBe(true)
  })
})
