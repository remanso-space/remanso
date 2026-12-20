// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { route, push, storeState, visited, github, clipboard } = vi.hoisted(
  () => ({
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
    visited: { repos: [] as { user: string; repo: string }[] },
    github: { fetchFile: vi.fn(), updateFile: vi.fn() },
    clipboard: { readText: vi.fn() }
  })
)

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

vi.mock("@/components/HwTopNav.vue", () => ({
  default: { template: "<nav><slot /></nav>" }
}))
vi.mock("@/components/ProfileModal.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/hooks/useGitHubContent.hook", () => ({
  useGitHubContent: () => github
}))

vi.mock("@/utils/notif", () => ({
  confirmMessage: vi.fn(),
  errorMessage: vi.fn()
}))

import {
  recentQuoteTargets,
  recordQuoteTarget
} from "@/modules/note/quote/quoteTargets"
import { errorMessage } from "@/utils/notif"

import QuoteView from "./QuoteView.vue"

const FICHE_PATH = "fiches/Bullshit Jobs.md"
const FICHE = [
  "# Bullshit Jobs",
  "",
  "## Chapitre 1",
  "",
  "Un.",
  "",
  "## Chapitre 3",
  "",
  "Trois.",
  "",
  "---",
  "",
  "## Références",
  "",
  "- Graeber, 2018",
  ""
].join("\n")

const FILES = [
  { path: "README.md", sha: "readme-sha" },
  { path: FICHE_PATH, sha: "bj-sha" },
  { path: "fiches/La Peste.md", sha: "peste-sha" }
]

const loadRepo = (user: string, repo: string) => {
  Object.assign(storeState, { user, repo, files: FILES, filesLoaded: true })
}

const subject = async () => {
  const wrapper = mount(QuoteView, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

const passage = (wrapper: Awaited<ReturnType<typeof subject>>) =>
  (wrapper.find('textarea[name="passage"]').element as HTMLTextAreaElement)
    .value

describe("QuoteView", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    storeState.setUserRepo.mockImplementation(loadRepo)
    Object.assign(storeState, {
      user: "",
      repo: "",
      files: [],
      filesLoaded: false,
      filesError: null
    })
    visited.repos = [{ user: "julien", repo: "notes" }]
    route.query = {}
    github.fetchFile.mockResolvedValue({
      kind: "ok",
      sha: "bj-sha",
      content: FICHE
    })
    github.updateFile.mockResolvedValue({ sha: "bj-sha-2", conflict: false })
    clipboard.readText.mockResolvedValue(
      "Un emploi rémunéré si inutile que même le salarié ne parvient pas à justifier son existence."
    )
    Object.defineProperty(navigator, "clipboard", {
      value: clipboard,
      configurable: true
    })
  })

  describe("with a latest note", () => {
    beforeEach(() =>
      recordQuoteTarget({ user: "julien", repo: "notes", path: FICHE_PATH })
    )

    it("opens on the latest note with the copied passage", async () => {
      const wrapper = await subject()

      expect(wrapper.find(".target-name").text()).toContain("Bullshit Jobs")
      expect(wrapper.find(".target-name").text()).toContain("julien/notes")
      expect(passage(wrapper)).toMatch(/^Un emploi rémunéré/)
      expect(storeState.setUserRepo).not.toHaveBeenCalled()
    })

    it("offers the note's chapters, the last one first", async () => {
      const wrapper = await subject()
      const select = wrapper.find('select[name="chapter"]')
        .element as HTMLSelectElement

      expect([...select.options].map((o) => o.text.trim())).toEqual([
        "Bullshit Jobs",
        "Chapitre 1",
        "Chapitre 3"
      ])
      expect(select.value).toBe("2")
    })

    it("prefers the shared text over the clipboard", async () => {
      route.query = {
        title: "Un passage partagé https://example.com",
        url: "https://example.com"
      }

      expect(passage(await subject())).toBe("Un passage partagé")
      expect(clipboard.readText).not.toHaveBeenCalled()
    })

    it("commits the quote at the end of the chapter, before the references", async () => {
      const wrapper = await subject()

      await wrapper.find('input[name="page"]').setValue("27")
      await wrapper.find("form").trigger("submit")
      await flushPromises()

      const { content, path, sha } = github.updateFile.mock.calls[0][0]
      expect(path).toBe(FICHE_PATH)
      expect(sha).toBe("bj-sha")
      expect(content).toContain(
        "Trois.\n\n> Un emploi rémunéré si inutile que même le salarié ne parvient pas à justifier son existence.\n> — p. 27\n\n---\n\n## Références"
      )
      expect(wrapper.find(".added").text()).toContain("Bullshit Jobs")
      expect(passage(wrapper)).toBe("")
    })

    it("retries once on a fresh copy when the note changed on GitHub", async () => {
      github.updateFile
        .mockResolvedValueOnce({ sha: null, conflict: true })
        .mockResolvedValueOnce({ sha: "bj-sha-3", conflict: false })
      github.fetchFile
        .mockResolvedValueOnce({ kind: "ok", sha: "bj-sha", content: FICHE })
        .mockResolvedValueOnce({
          kind: "ok",
          sha: "bj-sha-remote",
          content: FICHE.replace("Trois.", "Trois, édité ailleurs.")
        })
      const wrapper = await subject()

      await wrapper.find("form").trigger("submit")
      await flushPromises()

      const retry = github.updateFile.mock.calls[1][0]
      expect(retry.sha).toBe("bj-sha-remote")
      expect(retry.content).toContain("Trois, édité ailleurs.\n\n> Un emploi")
      expect(wrapper.find(".added").exists()).toBe(true)
    })

    it("says so when the quote cannot be saved", async () => {
      github.updateFile.mockResolvedValue({ sha: null, conflict: false })
      const wrapper = await subject()

      await wrapper.find("form").trigger("submit")
      await flushPromises()

      expect(errorMessage).toHaveBeenCalled()
      expect(wrapper.find(".added").exists()).toBe(false)
      expect(passage(wrapper)).toMatch(/^Un emploi/)
    })

    it("opens the note in the Igarapé after adding", async () => {
      const wrapper = await subject()
      await wrapper.find("form").trigger("submit")
      await flushPromises()

      await wrapper.find(".added button").trigger("click")

      expect(push).toHaveBeenCalledWith({
        name: "FluxNoteView",
        params: { user: "julien", repo: "notes" },
        query: { stackedNotes: "bj-sha-2" }
      })
    })

    it("changes the note through the picker", async () => {
      const wrapper = await subject()

      await wrapper.find(".target-row button").trigger("click")
      await flushPromises()
      expect(storeState.setUserRepo).toHaveBeenCalledWith("julien", "notes")

      await wrapper.find('input[type="search"]').setValue("peste")
      await wrapper.find(".result").trigger("click")
      await flushPromises()

      expect(github.fetchFile).toHaveBeenLastCalledWith("fiches/La Peste.md")
      expect(wrapper.find(".target-name").text()).toContain("La Peste")
    })

    it("asks for another note when the latest one is gone", async () => {
      github.fetchFile.mockResolvedValue({ kind: "missing" })

      const wrapper = await subject()

      expect(wrapper.text()).toContain("is no longer in julien/notes")
      expect(wrapper.find('input[type="search"]').exists()).toBe(true)
    })
  })

  it("starts on the picker without a latest note", async () => {
    const wrapper = await subject()

    expect(storeState.setUserRepo).toHaveBeenCalledWith("julien", "notes")
    expect(wrapper.find('input[type="search"]').exists()).toBe(true)
    expect(
      wrapper.find('button[type="submit"]').attributes("disabled")
    ).toBeDefined()
  })

  it("records the note quoted into", async () => {
    const wrapper = await subject()
    await wrapper.find('input[type="search"]').setValue("bullshit")
    await wrapper.find(".result").trigger("click")
    await flushPromises()

    await wrapper.find("form").trigger("submit")
    await flushPromises()

    expect(recentQuoteTargets("julien", "notes")).toEqual([FICHE_PATH])
  })

  it("asks to open a repo first when none was visited", async () => {
    visited.repos = []

    const wrapper = await subject()

    expect(wrapper.text()).toContain("Open one of your repositories")
    expect(wrapper.find("form").exists()).toBe(false)
  })
})
