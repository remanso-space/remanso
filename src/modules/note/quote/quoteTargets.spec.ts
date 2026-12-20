// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"

import {
  latestQuoteTarget,
  recentQuoteTargets,
  recordQuoteTarget
} from "./quoteTargets"

const record = (path: string, repo = "notes") =>
  recordQuoteTarget({ user: "julien", repo, path })

describe("quoteTargets", () => {
  beforeEach(() => localStorage.clear())

  it("lists the Notes quoted into, latest first", () => {
    record("a.md")
    record("b.md")

    expect(recentQuoteTargets("julien", "notes")).toEqual(["b.md", "a.md"])
  })

  it("keeps one entry per Path, moved to the front", () => {
    record("a.md")
    record("b.md")
    record("a.md")

    expect(recentQuoteTargets("julien", "notes")).toEqual(["a.md", "b.md"])
  })

  it("keeps ten per repo without dropping another repo's", () => {
    record("other.md", "other")
    for (let i = 0; i < 12; i++) record(`${i}.md`)

    const recent = recentQuoteTargets("julien", "notes")
    expect(recent).toHaveLength(10)
    expect(recent[0]).toBe("11.md")
    expect(recent).not.toContain("0.md")
    expect(recentQuoteTargets("julien", "other")).toEqual(["other.md"])
  })

  it("only lists the asked repo", () => {
    record("a.md", "other")

    expect(recentQuoteTargets("julien", "notes")).toEqual([])
  })

  it("survives corrupt storage", () => {
    localStorage.setItem("remanso.quoteTargets", "{not json")
    expect(recentQuoteTargets("julien", "notes")).toEqual([])

    record("a.md")
    expect(recentQuoteTargets("julien", "notes")).toEqual(["a.md"])
  })

  it("skips malformed entries", () => {
    localStorage.setItem(
      "remanso.quoteTargets",
      JSON.stringify([{ user: "julien" }, 3, null])
    )
    expect(recentQuoteTargets("julien", "notes")).toEqual([])
  })
  it("gives the latest Note quoted into across repos", () => {
    expect(latestQuoteTarget()).toBeNull()

    record("a.md")
    record("b.md", "other")

    expect(latestQuoteTarget()).toEqual({
      user: "julien",
      repo: "other",
      path: "b.md"
    })
  })
})
