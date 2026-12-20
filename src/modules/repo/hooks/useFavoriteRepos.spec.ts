// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { defineComponent, ref } from "vue"

import { DataType } from "@/data/DataType.enum"
import type { FavoriteRepo } from "@/modules/repo/models/FavoriteRepo"

// Read lazily by the mocks, once this module has run.
let stored: FavoriteRepo[] = []
const remote = vi.fn()
const put = vi.fn()
const did = ref<string | null>(null)
const username = ref<string | null>(null)

vi.mock("@/data/data", () => ({
  generateId: (type: string, id: string) => `${type}-${id}`,
  data: {
    getAll: async () => stored.map((f) => ({ ...f })),
    bulkUpdate: async (models: FavoriteRepo[]) => {
      for (const model of models) {
        stored = stored.filter((f) => f._id !== model._id).concat(model)
      }
      return true
    }
  }
}))
vi.mock("vue-atproto-login", () => ({
  useAtprotoLogin: () => ({
    did,
    getSession: async () => ({
      did: did.value,
      fetchHandler: vi.fn(),
      getTokenInfo: async () => ({
        scope: "atproto space:space.remanso.favorites"
      })
    })
  })
}))
vi.mock("@/hooks/useGitHubLogin.hook", () => ({
  useGitHubLogin: () => ({ username })
}))
vi.mock("@/modules/atproto/favoriteSpace", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listRemoteFavorites: () => remote(),
  putRemoteFavorite: (_: unknown, favorite: unknown) => put(favorite)
}))

import { useFavoriteRepos } from "./useFavoriteRepos.hook"

const mountHook = () => {
  let hook!: ReturnType<typeof useFavoriteRepos>
  mount(
    defineComponent({
      setup() {
        hook = useFavoriteRepos()
        return () => null
      }
    })
  )
  return hook
}

const synced: FavoriteRepo = {
  _id: `${DataType.FavoriteRepo}-1`,
  $type: DataType.FavoriteRepo,
  name: "notes",
  isPrivate: false,
  isFavorite: true,
  updatedAt: "2026-12-01T00:00:00.000Z"
}

describe("useFavoriteRepos owner backfill", () => {
  beforeEach(() => {
    stored = [{ ...synced }]
    remote.mockReset().mockResolvedValue([
      {
        repoId: "1",
        name: "notes",
        isPrivate: false,
        isFavorite: true,
        updatedAt: synced.updatedAt
      }
    ])
    put.mockReset().mockResolvedValue(undefined)
    did.value = null
    username.value = null
  })

  it("records the GitHub login as owner of favorites saved without one, keeping their date", async () => {
    const { savedFavoriteRepos } = mountHook()
    username.value = "alice"
    did.value = "did:plc:alice"
    await flushPromises()

    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        repoId: "1",
        owner: "alice",
        updatedAt: synced.updatedAt
      })
    )
    expect(savedFavoriteRepos.value[0].owner).toBe("alice")
  })

  it("leaves favorites ownerless without a GitHub login", async () => {
    const { savedFavoriteRepos } = mountHook()
    did.value = "did:plc:alice"
    await flushPromises()

    expect(put).not.toHaveBeenCalled()
    expect(savedFavoriteRepos.value[0].owner).toBeUndefined()
  })
})
