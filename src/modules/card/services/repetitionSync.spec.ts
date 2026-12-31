import { describe, expect, it } from "vitest"

import { DataType } from "@/data/DataType.enum"
import { RepetitionCard } from "@/modules/card/models/RepetitionCard"
import {
  cardFromEntry,
  cardIdFromPath,
  cardPathFromId,
  entryFromCard,
  mergeRepetitions,
  parseRepetitionFile,
  RepetitionEntries,
  repoCardPrefix,
  serializeRepetitionFile,
  unscopedCardId
} from "@/modules/card/services/repetitionSync"

const entry = (overrides: Partial<RepetitionEntries[string]> = {}) => ({
  level: 2,
  repeatDate: "2026-09-20T00:00:00.000Z",
  needsReview: false,
  updatedAt: "2026-09-12T10:00:00.000Z",
  ...overrides
})

describe("card ids", () => {
  it("round-trips a card path within its repo", () => {
    const id = cardIdFromPath("julien", "notes", "_cards/bayes-01.md")
    expect(id).toBe("RepetitionCard-julien/notes/_cards/bayes-01.md")
    expect(cardPathFromId("julien", "notes", id)).toBe("_cards/bayes-01.md")
  })

  it("lowercases owner and repo, not the path", () => {
    expect(cardIdFromPath("Julien", "Notes", "_cards/Bayes.md")).toBe(
      "RepetitionCard-julien/notes/_cards/Bayes.md"
    )
    expect(repoCardPrefix("Julien", "Notes")).toBe(
      "RepetitionCard-julien/notes/"
    )
  })

  it("gives the same path two ids in two repos", () => {
    expect(cardIdFromPath("julien", "notes", "_cards/a.md")).not.toBe(
      cardIdFromPath("julien", "other", "_cards/a.md")
    )
  })

  it("reads no path from another repo's id, nor from an unscoped one", () => {
    const other = cardIdFromPath("julien", "other", "_cards/a.md")
    expect(cardPathFromId("julien", "notes", other)).toBeUndefined()
    expect(
      cardPathFromId("julien", "notes", "RepetitionCard-_cards/a.md")
    ).toBeUndefined()
  })

  it("keeps the unscoped id of a card saved before ids carried the repo", () => {
    expect(unscopedCardId("_cards/a.md")).toBe("RepetitionCard-_cards/a.md")
  })
})

describe("entryFromCard", () => {
  it("normalises a legacy Date repeatDate to an ISO string", () => {
    const card: RepetitionCard = {
      _id: cardIdFromPath("julien", "notes", "_cards/a.md"),
      $type: DataType.RepetitionCard,
      level: 3,
      repeatDate: new Date("2026-09-20T00:00:00.000Z"),
      needsReview: false
    }

    expect(entryFromCard(card)).toEqual({
      level: 3,
      repeatDate: "2026-09-20T00:00:00.000Z",
      needsReview: false,
      updatedAt: "1970-01-01T00:00:00.000Z"
    })
  })

  it("survives a broken date", () => {
    const card = {
      _id: cardIdFromPath("julien", "notes", "_cards/a.md"),
      $type: DataType.RepetitionCard,
      level: 1,
      repeatDate: "not a date",
      needsReview: false
    } as RepetitionCard

    expect(entryFromCard(card).repeatDate).toBe("1970-01-01T00:00:00.000Z")
  })
})

describe("cardFromEntry", () => {
  it("rebuilds a document with the id derived from the path", () => {
    expect(cardFromEntry("julien", "notes", "_cards/a.md", entry())).toEqual({
      _id: "RepetitionCard-julien/notes/_cards/a.md",
      $type: DataType.RepetitionCard,
      level: 2,
      repeatDate: "2026-09-20T00:00:00.000Z",
      needsReview: false,
      updatedAt: "2026-09-12T10:00:00.000Z"
    })
  })
})

describe("mergeRepetitions", () => {
  it("keeps the most recently answered side", () => {
    const local = {
      "a.md": entry({ level: 2, updatedAt: "2026-09-12T10:00:00.000Z" })
    }
    const remote = {
      "a.md": entry({ level: 5, updatedAt: "2026-09-12T11:00:00.000Z" })
    }

    expect(mergeRepetitions(local, remote)["a.md"].level).toBe(5)
  })

  it("keeps the local answer when it is the newer one", () => {
    const local = {
      "a.md": entry({ level: 2, updatedAt: "2026-09-12T12:00:00.000Z" })
    }
    const remote = {
      "a.md": entry({ level: 5, updatedAt: "2026-09-12T11:00:00.000Z" })
    }

    expect(mergeRepetitions(local, remote)["a.md"].level).toBe(2)
  })

  it("takes cards only one side knows about", () => {
    const merged = mergeRepetitions(
      { "a.md": entry() },
      { "b.md": entry({ level: 7 }) }
    )

    expect(Object.keys(merged).sort()).toEqual(["a.md", "b.md"])
    expect(merged["b.md"].level).toBe(7)
  })

  it("does not mutate its inputs", () => {
    const local = { "a.md": entry() }
    mergeRepetitions(local, {
      "a.md": entry({ level: 9, updatedAt: "2027-01-01T00:00:00.000Z" })
    })

    expect(local["a.md"].level).toBe(2)
  })
})

describe("parseRepetitionFile", () => {
  it("reads the cards back", () => {
    const raw = serializeRepetitionFile({ "a.md": entry() })
    expect(parseRepetitionFile(raw)).toEqual({ "a.md": entry() })
  })

  it("returns nothing for invalid JSON", () => {
    expect(parseRepetitionFile("{ nope")).toEqual({})
  })

  it("drops malformed entries instead of poisoning the state", () => {
    const raw = JSON.stringify({
      version: 1,
      cards: { "a.md": entry(), "b.md": { level: "high" } }
    })

    expect(Object.keys(parseRepetitionFile(raw))).toEqual(["a.md"])
  })
})

describe("serializeRepetitionFile", () => {
  it("sorts keys and ends with a newline so git diffs stay readable", () => {
    const raw = serializeRepetitionFile({
      "b.md": entry(),
      "a.md": entry()
    })

    expect(raw.endsWith("\n")).toBe(true)
    expect(raw.indexOf('"a.md"')).toBeLessThan(raw.indexOf('"b.md"'))
    expect(JSON.parse(raw).version).toBe(1)
  })
})
