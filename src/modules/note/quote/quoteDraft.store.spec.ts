import { createPinia, setActivePinia } from "pinia"
import { beforeEach, describe, expect, it } from "vitest"

import { useQuoteDraftStore } from "./quoteDraft.store"

const DRAFT = {
  user: "julien",
  repo: "notes",
  path: "fiches/La Peste.md",
  text: "Passage."
}

describe("useQuoteDraftStore", () => {
  beforeEach(() => setActivePinia(createPinia()))

  it("hands the draft to the matching Note and clears it", () => {
    const store = useQuoteDraftStore()
    store.set(DRAFT)

    expect(store.take("julien", "notes", "fiches/La Peste.md")).toEqual(DRAFT)
    expect(store.draft).toBeNull()
    expect(store.take("julien", "notes", "fiches/La Peste.md")).toBeNull()
  })

  it.each([
    ["another user", "someone", "notes", DRAFT.path],
    ["another repo", "julien", "other", DRAFT.path],
    ["another Path", "julien", "notes", "fiches/L'Étranger.md"]
  ])("keeps the draft for %s", (_, user, repo, path) => {
    const store = useQuoteDraftStore()
    store.set(DRAFT)

    expect(store.take(user, repo, path)).toBeNull()
    expect(store.draft).toEqual(DRAFT)
  })

  it("has nothing to take before a draft is set", () => {
    expect(useQuoteDraftStore().take("julien", "notes", DRAFT.path)).toBeNull()
  })
})
