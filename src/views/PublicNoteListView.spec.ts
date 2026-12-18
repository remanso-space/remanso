import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"
import { createMemoryHistory, createRouter } from "vue-router"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthors: vi.fn(async () => new Map())
}))
vi.mock("@/modules/atproto/getAuthorProfile", () => ({
  getAuthorProfiles: vi.fn(async () => new Map())
}))
vi.mock("vue-atproto-login", () => ({
  useAtprotoLogin: () => ({ did: ref("did:plc:me"), isLoggedIn: ref(true) })
}))
// Read lazily by the mock below, once this module has run.
const followsState = {
  follows: ref(new Set(["did:plc:a"])),
  loaded: ref(true),
  error: ref<Error | null>(null),
  reload: vi.fn()
}
vi.mock("@/hooks/useFollows.hook", () => ({
  useFollows: () => followsState
}))
vi.mock("@/components/HomeButton.vue", () => ({
  default: { template: "<button />" }
}))
vi.mock("@/components/UserPill.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/components/ProfileModal.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/components/PublicNoteList.vue", () => ({
  default: {
    props: ["notes", "canLoadMore", "onLoadMore"],
    template:
      '<ul class="public-note-list"><li v-for="n in notes" :key="n.rkey">{{ n.title }}</li></ul>'
  }
}))

import PublicNoteList from "@/components/PublicNoteList.vue"

import PublicNoteListView from "./PublicNoteListView.vue"

const mountOn = async (tab: "all" | "following") => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/pub",
        name: "PublicNoteListView",
        component: { template: "<div />" }
      }
    ]
  })
  await router.push(tab === "following" ? "/pub?tab=following" : "/pub")
  await router.isReady()

  const wrapper = mount(PublicNoteListView, {
    global: { plugins: [router] }
  })
  const onLoadMore = wrapper
    .findComponent(PublicNoteList)
    .props("onLoadMore") as () => Promise<void>
  void onLoadMore()
  await flushPromises()
  return wrapper
}

describe("PublicNoteListView", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
    followsState.follows.value = new Set(["did:plc:a"])
    followsState.loaded.value = true
    followsState.error.value = null
    followsState.reload.mockReset()
  })

  it("says nobody followed has published when you follow no one", async () => {
    followsState.follows.value = new Set()
    const wrapper = await mountOn("following")

    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain("Nobody you follow has published yet.")
  })

  it("offers to try again when the follows cannot be fetched", async () => {
    followsState.follows.value = new Set()
    followsState.loaded.value = false
    followsState.error.value = new Error("offline")
    const wrapper = await mountOn("following")

    expect(wrapper.text()).toContain(
      "Couldn't load public notes. Check your connection."
    )
    await wrapper.find("button.retry").trigger("click")
    expect(followsState.reload).toHaveBeenCalled()
  })

  for (const tab of ["all", "following"] as const) {
    it(`offers to try again when the ${tab} feed fails`, async () => {
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"))
      const wrapper = await mountOn(tab)

      expect(wrapper.text()).toContain(
        "Couldn't load public notes. Check your connection."
      )
      const retry = wrapper.find("button.retry")
      expect(retry.text()).toBe("Try again")

      fetchMock.mockReset()
      fetchMock.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          notes: [{ did: "did:plc:a", rkey: "1", title: "One" }]
        })
      })
      await retry.trigger("click")
      await flushPromises()

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(wrapper.text()).not.toContain("Couldn't load public notes.")
      expect(wrapper.findAll("li")).toHaveLength(1)
    })
  }

  it("says so when nothing is published", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ notes: [] })
    })
    const wrapper = await mountOn("all")

    expect(wrapper.text()).toContain("No published notes yet.")
  })

  it("says so when nobody followed has published", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ notes: [] })
    })
    const wrapper = await mountOn("following")

    expect(wrapper.text()).toContain("Nobody you follow has published yet.")
    expect(wrapper.text()).not.toContain("No published notes yet.")
  })

  it("shows no empty line before the first page answers", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const wrapper = await mountOn("all")

    expect(wrapper.text()).not.toContain("No published notes yet.")
    expect(wrapper.text()).not.toContain("Couldn't load")
  })

  it("names the page and offers its tabs as keyboard-reachable buttons", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ notes: [], cursor: undefined })
    })
    const wrapper = await mountOn("all")

    expect(wrapper.find("h1").text()).toBe("Public notes")
    const tabs = wrapper.findAll('button[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(["All", "Following"])
    expect(tabs[0].attributes("aria-selected")).toBe("true")
    expect(tabs[1].attributes("aria-selected")).toBe("false")
  })
})
