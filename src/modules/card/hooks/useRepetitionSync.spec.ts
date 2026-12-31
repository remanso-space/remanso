// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { defineComponent, ref } from "vue"

import { DataType } from "@/data/DataType.enum"
import type { CardReview } from "@/modules/atproto/cardReviewSpace"
import type { RepetitionCard } from "@/modules/card/models/RepetitionCard"

// Read lazily by the mocks, once this module has run.
let stored = new Map<string, Record<string, unknown>>()
const fetchFile = vi.fn()
const otherGitHubCalls: string[] = []
const list = vi.fn()
const put = vi.fn()
const did = ref<string | null>(null)
let grantedScope = "atproto space:space.remanso.cards"

vi.mock("@/data/data", () => ({
  data: {
    get: async (id: string) => {
      const doc = stored.get(id)
      return doc ? { ...doc } : null
    },
    getAll: async ({ prefix }: { prefix: string }) =>
      [...stored.values()]
        .filter((doc) => String(doc._id).startsWith(prefix))
        .map((doc) => ({ ...doc })),
    add: async (doc: Record<string, unknown>) => {
      stored.set(String(doc._id), { ...doc })
      return true
    },
    bulkUpdate: async (docs: Record<string, unknown>[]) => {
      for (const doc of docs) stored.set(String(doc._id), { ...doc })
      return true
    },
    remove: async (id: string) => stored.delete(id)
  }
}))
vi.mock("vue-atproto-login", () => ({
  useAtprotoLogin: () => ({
    did,
    getSession: async () => ({
      did: did.value,
      fetchHandler: vi.fn(),
      getTokenInfo: async () => ({ scope: grantedScope })
    })
  })
}))
vi.mock("@/hooks/useGitHubContent.hook", () => ({
  useGitHubContent: () =>
    new Proxy(
      {},
      {
        get: (_, name) =>
          name === "fetchFile"
            ? fetchFile
            : async () => otherGitHubCalls.push(String(name))
      }
    )
}))
vi.mock("@/modules/repo/store/userRepo.store", () => ({
  useUserRepoStore: () => ({ user: "Julien", repo: "Notes", canPush: true })
}))
vi.mock("@/modules/atproto/cardReviewSpace", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listCardReviews: (_: unknown, owner: string, repo: string) =>
    list(owner, repo),
  putCardReview: (_: unknown, review: CardReview) => put(review)
}))

import { useRepetitionSync } from "./useRepetitionSync"

const mountHook = () => {
  let hook!: ReturnType<typeof useRepetitionSync>
  mount(
    defineComponent({
      setup() {
        hook = useRepetitionSync()
        return () => null
      }
    })
  )
  return hook
}

const entry = (updatedAt: string, level = 2) => ({
  level,
  repeatDate: "2026-12-30T00:00:00.000Z",
  needsReview: false,
  updatedAt
})

const scopedId = (path: string) => `RepetitionCard-julien/notes/${path}`
const marker = "RepetitionSyncMigrated-julien/notes"

const doc = (id: string, updatedAt: string, level = 2): RepetitionCard => ({
  _id: id,
  $type: DataType.RepetitionCard,
  ...entry(updatedAt, level)
})

const review = (path: string, updatedAt: string, level = 2): CardReview => ({
  owner: "Julien",
  repo: "Notes",
  path,
  ...entry(updatedAt, level)
})

const seed = (...docs: object[]) => {
  for (const d of docs)
    stored.set(String((d as { _id?: string })._id), { ...d })
}

const levelOf = (id: string) => stored.get(id)?.level

describe("useRepetitionSync", () => {
  beforeEach(() => {
    stored = new Map()
    seed({ _id: marker, $type: "RepetitionSyncMigrated" })
    fetchFile.mockReset().mockResolvedValue({ kind: "missing" })
    otherGitHubCalls.length = 0
    list.mockReset().mockResolvedValue([])
    put.mockReset().mockResolvedValue(undefined)
    did.value = "did:plc:reader"
    grantedScope = "atproto space:space.remanso.cards"
  })

  it("stays local when signed out of ATProto", async () => {
    did.value = null
    seed(doc(scopedId("_cards/a.md"), "2026-12-20T00:00:00.000Z"))

    const { sync, needsCardsSignIn } = mountHook()

    expect(await sync(["_cards/a.md"])).toBe(false)
    expect(list).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
    expect(needsCardsSignIn.value).toBe(false)
  })

  it("stays local and asks for a new sign-in without the Cards scope", async () => {
    grantedScope = "atproto space:space.remanso.favorites"

    const { sync, needsCardsSignIn } = mountHook()

    expect(await sync(["_cards/a.md"])).toBe(false)
    expect(list).not.toHaveBeenCalled()
    expect(needsCardsSignIn.value).toBe(true)
  })

  it("merges both ways, the latest answer winning per Card", async () => {
    seed(
      doc(scopedId("_cards/a.md"), "2026-12-20T00:00:00.000Z", 3),
      doc(scopedId("_cards/b.md"), "2026-12-10T00:00:00.000Z", 2),
      doc(scopedId("_cards/new.md"), new Date(0).toISOString(), 1)
    )
    list.mockResolvedValue([
      review("_cards/a.md", "2026-12-15T00:00:00.000Z", 5),
      review("_cards/b.md", "2026-12-18T00:00:00.000Z", 6),
      review("_cards/c.md", "2026-12-01T00:00:00.000Z", 4)
    ])

    const { sync } = mountHook()

    expect(await sync(["_cards/a.md", "_cards/b.md", "_cards/c.md"])).toBe(true)
    expect(list).toHaveBeenCalledWith("Julien", "Notes")
    expect(levelOf(scopedId("_cards/a.md"))).toBe(3)
    expect(levelOf(scopedId("_cards/b.md"))).toBe(6)
    expect(levelOf(scopedId("_cards/c.md"))).toBe(4)
    // Only the Card answered here and stale on the space is written; a Card
    // never answered stays off the space.
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledWith(
      review("_cards/a.md", "2026-12-20T00:00:00.000Z", 3)
    )
  })

  it("leaves the Cards of other repos alone", async () => {
    seed(
      doc("RepetitionCard-julien/other/_cards/a.md", "2026-12-20T00:00:00.000Z")
    )

    const { sync } = mountHook()
    await sync(["_cards/a.md"])

    expect(put).not.toHaveBeenCalled()
  })

  it("never writes .remanso.cards.json", async () => {
    seed(doc(scopedId("_cards/a.md"), "2026-12-20T00:00:00.000Z"))
    stored.delete(marker)
    fetchFile.mockResolvedValue({
      kind: "ok",
      sha: "abc",
      content: JSON.stringify({
        version: 1,
        cards: { "_cards/b.md": entry("2026-12-01T00:00:00.000Z") }
      })
    })

    const { sync, pushNow } = mountHook()
    await sync(["_cards/a.md", "_cards/b.md"])
    await pushNow()

    expect(otherGitHubCalls).toEqual([])
  })

  describe("first sync of a repo", () => {
    beforeEach(() => {
      stored.delete(marker)
    })

    it("imports .remanso.cards.json and pushes it to the space", async () => {
      seed(doc(scopedId("_cards/a.md"), "2026-12-20T00:00:00.000Z", 3))
      fetchFile.mockResolvedValue({
        kind: "ok",
        sha: "abc",
        content: JSON.stringify({
          version: 1,
          cards: {
            "_cards/a.md": entry("2026-12-01T00:00:00.000Z", 7),
            "_cards/b.md": entry("2026-12-02T00:00:00.000Z", 5)
          }
        })
      })

      const { sync } = mountHook()
      await sync(["_cards/a.md", "_cards/b.md"])

      expect(fetchFile).toHaveBeenCalledWith(".remanso.cards.json")
      expect(levelOf(scopedId("_cards/a.md"))).toBe(3)
      expect(levelOf(scopedId("_cards/b.md"))).toBe(5)
      expect(put.mock.calls.map(([r]) => [r.path, r.level])).toEqual([
        ["_cards/a.md", 3],
        ["_cards/b.md", 5]
      ])
      expect(stored.has(marker)).toBe(true)
    })

    it("imports the file even when signed out, so the progress stays", async () => {
      did.value = null
      fetchFile.mockResolvedValue({
        kind: "ok",
        sha: "abc",
        content: JSON.stringify({
          version: 1,
          cards: { "_cards/b.md": entry("2026-12-02T00:00:00.000Z", 5) }
        })
      })

      const { sync } = mountHook()
      expect(await sync(["_cards/b.md"])).toBe(false)

      expect(levelOf(scopedId("_cards/b.md"))).toBe(5)
      expect(stored.has(marker)).toBe(true)
    })

    it("adopts unscoped docs of this repo's Cards and deletes them", async () => {
      seed(
        doc("RepetitionCard-_cards/a.md", "2026-12-20T00:00:00.000Z", 4),
        doc("RepetitionCard-_cards/elsewhere.md", "2026-12-20T00:00:00.000Z")
      )

      const { sync } = mountHook()
      await sync(["_cards/a.md"])

      expect(levelOf(scopedId("_cards/a.md"))).toBe(4)
      expect(stored.has("RepetitionCard-_cards/a.md")).toBe(false)
      expect(stored.has("RepetitionCard-_cards/elsewhere.md")).toBe(true)
      expect(stored.has(scopedId("_cards/elsewhere.md"))).toBe(false)
      expect(put).toHaveBeenCalledWith(
        review("_cards/a.md", "2026-12-20T00:00:00.000Z", 4)
      )
    })

    it("keeps a newer scoped doc over an older unscoped one", async () => {
      seed(
        doc(scopedId("_cards/a.md"), "2026-12-21T00:00:00.000Z", 6),
        doc("RepetitionCard-_cards/a.md", "2026-12-20T00:00:00.000Z", 4)
      )

      const { sync } = mountHook()
      await sync(["_cards/a.md"])

      expect(levelOf(scopedId("_cards/a.md"))).toBe(6)
      expect(stored.has("RepetitionCard-_cards/a.md")).toBe(false)
    })

    it("runs once per repo", async () => {
      const { sync } = mountHook()
      await sync(["_cards/a.md"])
      seed(doc("RepetitionCard-_cards/a.md", "2026-12-20T00:00:00.000Z", 4))
      await sync(["_cards/a.md"])

      expect(fetchFile).toHaveBeenCalledTimes(1)
      expect(stored.has("RepetitionCard-_cards/a.md")).toBe(true)
      expect(stored.has(scopedId("_cards/a.md"))).toBe(false)
    })

    it("retries on the next sync when GitHub is unreachable", async () => {
      fetchFile.mockResolvedValueOnce({ kind: "offline" })

      const { sync } = mountHook()
      await sync(["_cards/a.md"])
      expect(stored.has(marker)).toBe(false)

      await sync(["_cards/a.md"])
      expect(fetchFile).toHaveBeenCalledTimes(2)
      expect(stored.has(marker)).toBe(true)
    })

    it("waits for the repo's Card files before migrating", async () => {
      const { sync } = mountHook()
      await sync([])

      expect(fetchFile).not.toHaveBeenCalled()
      expect(stored.has(marker)).toBe(false)
    })
  })

  it("batches a burst of answers into one sync", async () => {
    vi.useFakeTimers()
    try {
      const { sync, pushSoon } = mountHook()
      await sync(["_cards/a.md"])
      list.mockClear()

      pushSoon()
      pushSoon()
      pushSoon()
      await vi.advanceTimersByTimeAsync(2_000)
      await flushPromises()

      expect(list).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
