import { flushPromises, mount } from "@vue/test-utils"
import { createPinia, setActivePinia } from "pinia"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { route, push, storeState, visited } = vi.hoisted(() => ({
  route: { query: {} as Record<string, string> },
  push: vi.fn(),
  storeState: {
    user: "",
    repo: "",
    files: [] as { path?: string; sha?: string }[],
    filesLoaded: false,
    filesError: null as "auth" | "network" | null,
    setUserRepo: vi.fn()
  },
  visited: { repos: [] as { user: string; repo: string }[] }
}))

vi.mock("vue-router", () => ({
  useRoute: () => route,
  useRouter: () => ({ push })
}))

vi.mock("@/modules/repo/store/userRepo.store", () => ({
  useUserRepoStore: () => storeState
}))

vi.mock("@/modules/history/hooks/useLastVisitedRepos.hook", async () => {
  const { ref } = await import("vue")
  return {
    useLastVisitedRepos: () => ({ lastVisitedRepos: ref(visited.repos) })
  }
})

vi.mock("@/utils/notif", () => ({ errorMessage: vi.fn() }))

import { useQuoteDraftStore } from "@/modules/note/quote/quoteDraft.store"

import ShareQuote from "./ShareQuote.vue"

const FILES = [
  { path: "README.md", sha: "readme-sha" },
  { path: "fiches/Le Capital au XXIe siècle.md", sha: "capital-sha" },
  { path: "fiches/La Peste.md", sha: "peste-sha" }
]

const loadRepo = (user: string, repo: string) => {
  storeState.user = user
  storeState.repo = repo
  storeState.files = FILES
  storeState.filesLoaded = true
}

describe("ShareQuote", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    push.mockReset()
    storeState.setUserRepo.mockReset()
    storeState.setUserRepo.mockImplementation(loadRepo)
    Object.assign(storeState, {
      user: "",
      repo: "",
      files: [],
      filesLoaded: false,
      filesError: null
    })
    visited.repos = [{ user: "julien", repo: "notes" }]
    route.query = { text: "Le capital est du travail mort." }
  })

  it("renders the shared text", () => {
    const wrapper = mount(ShareQuote)

    expect(wrapper.find(".passage").text()).toBe(
      "Le capital est du travail mort."
    )
  })

  it("falls back to the title and drops a trailing url", () => {
    route.query = {
      title: "Un passage https://example.com/page",
      url: "https://example.com/page"
    }

    expect(mount(ShareQuote).find(".passage").text()).toBe("Un passage")
  })

  it("loads the first recently visited repo", () => {
    mount(ShareQuote)

    expect(storeState.setUserRepo).toHaveBeenCalledWith("julien", "notes")
  })

  it("asks to open a repo first when none was visited", () => {
    visited.repos = []

    const wrapper = mount(ShareQuote)

    expect(wrapper.text()).toContain("Open one of your repositories")
    expect(wrapper.find("input").exists()).toBe(false)
  })

  it("sets the draft and opens the picked note in the Igarapé", async () => {
    const wrapper = mount(ShareQuote)
    await flushPromises()

    await wrapper.find("input").setValue("capi xxi")
    await wrapper.find(".result").trigger("click")

    expect(useQuoteDraftStore().draft).toEqual({
      user: "julien",
      repo: "notes",
      path: "fiches/Le Capital au XXIe siècle.md",
      text: "Le capital est du travail mort."
    })
    expect(push).toHaveBeenCalledWith({
      name: "FluxNoteView",
      params: { user: "julien", repo: "notes" },
      query: { stackedNotes: "capital-sha" }
    })
  })
})
