// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { nextTick } from "vue"

import { useFleetingDraft } from "./useFleetingDraft"

describe("useFleetingDraft", () => {
  beforeEach(() => localStorage.clear())

  it("survives a reload", async () => {
    const first = useFleetingDraft("me", "notes")
    first.draft.value = "an idea"
    await nextTick()

    const reloaded = useFleetingDraft("me", "notes")
    expect(reloaded.draft.value).toBe("an idea")
    expect(reloaded.hasDraft).toBe(true)
  })

  it("keeps drafts apart per repo", async () => {
    useFleetingDraft("me", "notes").draft.value = "an idea"
    await nextTick()

    expect(useFleetingDraft("me", "other").draft.value).toBe("")
  })

  it("forgets the draft once cleared", async () => {
    const first = useFleetingDraft("me", "notes")
    first.draft.value = "an idea"
    await nextTick()
    first.clearDraft()
    await nextTick()

    expect(useFleetingDraft("me", "notes").hasDraft).toBe(false)
  })
})
