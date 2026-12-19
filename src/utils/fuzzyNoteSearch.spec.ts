import { describe, expect, it } from "vitest"

import { searchNotes } from "./fuzzyNoteSearch"

const PATHS = [
  "README.md",
  "fiches/Le Capital au XXIe siècle.md",
  "fiches/L'Étranger.md",
  "capital/notes.md",
  "inbox/xxi-idea.md",
  "images/capital-xxi.png",
  "fiches/La Peste.md"
]

describe("searchNotes", () => {
  it("finds the Capital fiche from a fragment of each word", () => {
    expect(searchNotes(PATHS, "capi xxi")[0]).toBe(
      "fiches/Le Capital au XXIe siècle.md"
    )
  })

  it("lets words come in any order", () => {
    expect(searchNotes(PATHS, "xxi capi")).toEqual(
      searchNotes(PATHS, "capi xxi")
    )
  })

  it("ignores accents and case", () => {
    expect(searchNotes(PATHS, "etranger")).toEqual(["fiches/L'Étranger.md"])
    expect(searchNotes(PATHS, "ÉTRANGER")).toEqual(["fiches/L'Étranger.md"])
  })

  it("ranks a filename match above a folder-only match", () => {
    expect(searchNotes(PATHS, "capital")).toEqual([
      "fiches/Le Capital au XXIe siècle.md",
      "capital/notes.md"
    ])
  })

  it("ranks a contiguous match above a scattered one", () => {
    const paths = ["a/pxexsxtxe.md", "a/peste.md"]
    expect(searchNotes(paths, "peste")).toEqual([
      "a/peste.md",
      "a/pxexsxtxe.md"
    ])
  })

  it("ranks a start-of-word match above a mid-word one", () => {
    const paths = ["a/compeste.md", "a/la peste.md"]
    expect(searchNotes(paths, "peste")[0]).toBe("a/la peste.md")
  })

  it("prefers the shorter Path when everything else ties", () => {
    expect(searchNotes(["a/longer/peste.md", "a/peste.md"], "peste")).toEqual([
      "a/peste.md",
      "a/longer/peste.md"
    ])
  })

  it("returns nothing for an empty query", () => {
    expect(searchNotes(PATHS, "   ")).toEqual([])
  })

  it("leaves non-markdown files out", () => {
    expect(searchNotes(PATHS, "capital xxi")).not.toContain(
      "images/capital-xxi.png"
    )
  })

  it("drops Paths that miss one of the words", () => {
    expect(searchNotes(PATHS, "capital zzz")).toEqual([])
  })

  it("caps the results", () => {
    const paths = Array.from({ length: 30 }, (_, i) => `n/note ${i}.md`)
    expect(searchNotes(paths, "note")).toHaveLength(20)
    expect(searchNotes(paths, "note", 5)).toHaveLength(5)
  })
})
