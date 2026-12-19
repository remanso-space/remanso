import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthors: vi.fn(async () => new Map())
}))
vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() })
}))
vi.mock("vue-atproto-login", () => ({
  useAtprotoLogin: () => ({ isLoggedIn: ref(false), handle: ref("") })
}))
vi.mock("@/modules/repo/hooks/useFavoriteRepos.hook", () => ({
  useFavoriteRepos: () => ({ savedFavoriteRepos: ref([]) })
}))
vi.mock("@/modules/history/hooks/useLastVisitedRepos.hook", () => ({
  useLastVisitedRepos: () => ({ lastVisitedRepos: ref([]) })
}))
vi.mock("@/modules/card/hooks/useNeedReviewCards", () => ({
  useNeedReviewCards: () => ({ cardsToReview: ref([]) })
}))
vi.mock("@/components/GhRepoForm.vue", () => ({
  default: { template: "<div><slot /></div>" }
}))
vi.mock("@/components/HwTopNav.vue", () => ({
  default: { template: "<div><slot /></div>" }
}))
vi.mock("@/components/ProfileModal.vue", () => ({
  default: { template: "<div><slot /></div>" }
}))
vi.mock("@/components/ThemeSwap.vue", () => ({
  default: { template: "<div><slot /></div>" }
}))

// Read lazily by the mock below, once this module has run.
const accessToken = ref("")
vi.mock("@/hooks/useGitHubLogin.hook", () => ({
  useGitHubLogin: () => ({ username: ref("alice"), accessToken })
}))

import { recordQuoteTarget } from "@/modules/note/quote/quoteTargets"

import WelcomeWorld from "./WelcomeWorld.vue"

const FAILURE = "Couldn't load public notes. Check your connection."

const factory = () => mount(WelcomeWorld)

describe("WelcomeWorld public notes", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
    accessToken.value = ""
  })

  it("does not say nothing has drifted in before the first load answers", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const wrapper = factory()

    // The very first render, before onMounted's load flips isLoading.
    expect(wrapper.text()).not.toContain("Nothing has drifted in yet.")
    await flushPromises()
    expect(wrapper.text()).not.toContain("Nothing has drifted in yet.")
  })

  it("says nothing has drifted in once the network answers with no notes", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ notes: [] })
    })
    const wrapper = factory()
    await flushPromises()

    expect(wrapper.text()).toContain("Nothing has drifted in yet.")
    expect(wrapper.text()).not.toContain(FAILURE)
  })

  it("shows the failure and a retry when the fetch is rejected", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"))
    const wrapper = factory()
    await flushPromises()

    expect(wrapper.text()).toContain(FAILURE)
    expect(wrapper.text()).not.toContain("Nothing has drifted in yet.")

    fetchMock.mockReset()
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        notes: [
          {
            did: "did:plc:a",
            rkey: "1",
            title: "Drifted",
            publishedAt: "2026-05-12T10:00:00Z"
          }
        ]
      })
    })
    await wrapper.find("button.retry").trigger("click")
    await flushPromises()

    expect(wrapper.text()).not.toContain(FAILURE)
    expect(wrapper.findAll(".network-card")).toHaveLength(1)
  })

  it("shows the failure in the signed-in sidebar too", async () => {
    accessToken.value = "token"
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"))
    const wrapper = factory()
    await flushPromises()

    expect(wrapper.findAll("button.retry")).toHaveLength(2)
    expect(wrapper.text().split(FAILURE)).toHaveLength(3)
  })
})

describe("WelcomeWorld quote card", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {}))
    )
    accessToken.value = "token"
    localStorage.clear()
  })

  it("offers to quote into the latest note quoted into", () => {
    recordQuoteTarget({
      user: "alice",
      repo: "notes",
      path: "fiches/Bullshit Jobs.md"
    })

    const card = factory().find(".quote-card")

    expect(card.text()).toContain("Quote into Bullshit Jobs")
    expect(card.text()).toContain("alice / notes")
  })

  it("stays hidden before any quote", () => {
    expect(factory().find(".quote-card").exists()).toBe(false)
  })
})
