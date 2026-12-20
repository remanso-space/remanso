// @vitest-environment jsdom
import { mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { reactive, ref } from "vue"

const { storeState } = vi.hoisted(() => ({
  storeState: {} as {
    files: unknown[]
    filesLoaded: boolean
    filesError: "auth" | "network" | null
    loadError: "auth" | "network" | null
    readme: string | null | undefined
    setUserRepo: ReturnType<typeof vi.fn>
    resetFiles: ReturnType<typeof vi.fn>
  }
}))

// Read lazily by the mock below, once this module has run.
const isLogged = ref(false)

vi.mock("@/modules/repo/store/userRepo.store", () => ({
  useUserRepoStore: () => storeState
}))
vi.mock("@/modules/user/hooks/useUserSettings.hook", () => ({
  useUserSettings: vi.fn()
}))
vi.mock("@/modules/history/hooks/useVisitRepo.hook", () => ({
  useVisitRepo: () => ({ visitRepo: vi.fn() })
}))
vi.mock("@/hooks/useMarkdown.hook", () => ({
  markdownBuilder: () => ({ toHTML: (s: string) => (s ? `<p>${s}</p>` : "") })
}))
vi.mock("@/hooks/useLinks.hook", () => ({
  useLinks: () => ({ listenToClick: vi.fn() })
}))
vi.mock("@/hooks/useMarkdownPostRender.hook", () => ({
  useMarkdownPostRender: vi.fn()
}))
vi.mock("@/hooks/useRouteQueryStackedNotes.hook", () => ({
  useRouteQueryStackedNotes: () => ({
    stackedNotes: ref([]),
    justAddedNote: ref(null),
    scrollToFocusedNote: vi.fn(),
    scrollToLastStackedNote: vi.fn()
  })
}))
vi.mock("@/hooks/useResolveLiveNotes.hook", () => ({
  useResolveLiveNotes: vi.fn()
}))
vi.mock("@/hooks/useNoteView.hook", () => ({
  useNoteView: () => ({ titles: ref({}) })
}))
vi.mock("@/hooks/useGitHubLogin.hook", () => ({
  useGitHubLogin: () => ({ isLogged })
}))
vi.mock("@/hooks/useResizeContainer.hook", () => ({
  useResizeContainer: vi.fn()
}))
vi.mock("@/modules/note/components/CacheAllNote.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/components/HeaderNote.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/components/StackedNote.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/components/SignInGithub.vue", () => ({
  default: { template: "<button>Sign in</button>" }
}))

import FluxNote from "./FluxNote.vue"

const mountAssembled = (content: string, slots = {}) =>
  mount(FluxNote, {
    props: { user: "alice", repo: "notes", content },
    slots
  })

const reset = () => {
  Object.assign(
    storeState,
    reactive({
      files: [],
      filesLoaded: false,
      filesError: null,
      loadError: null,
      readme: undefined,
      setUserRepo: vi.fn(),
      resetFiles: vi.fn()
    })
  )
  isLogged.value = false
}

describe("FluxNote with assembled content", () => {
  beforeEach(reset)

  it("shows the skeleton while the file tree is still loading", () => {
    const wrapper = mountAssembled("")

    expect(wrapper.find(".skeleton").exists()).toBe(true)
    expect(wrapper.text()).not.toContain("private")
    expect(wrapper.text()).not.toContain("not accessible")
  })

  it("shows the network error when the tree could not be fetched", () => {
    storeState.filesError = "network"
    storeState.loadError = "network"
    const wrapper = mountAssembled("")

    expect(wrapper.find(".repo-network-error").exists()).toBe(true)
    expect(wrapper.find(".skeleton").exists()).toBe(false)
    expect(wrapper.text()).not.toContain("private")
    expect(wrapper.text()).not.toContain("not accessible")
  })

  it("keeps loading while only the README failed", () => {
    storeState.loadError = "auth"
    const wrapper = mountAssembled("")

    expect(wrapper.find(".skeleton").exists()).toBe(true)
    expect(wrapper.find(".repo-network-error").exists()).toBe(false)
  })

  it("shows the empty state once the tree is loaded and the list is empty", () => {
    storeState.filesLoaded = true
    const wrapper = mountAssembled("")

    expect(wrapper.text()).toContain("Nothing here yet.")
    expect(wrapper.find(".skeleton").exists()).toBe(false)
    expect(wrapper.text()).not.toContain("private")
    expect(wrapper.text()).not.toContain("not accessible")
  })

  it("lets the parent word the empty state", () => {
    storeState.filesLoaded = true
    const wrapper = mountAssembled("", { empty: "Your inbox is empty." })

    expect(wrapper.text()).toContain("Your inbox is empty.")
    expect(wrapper.text()).not.toContain("Nothing here yet.")
  })

  it("renders the list when there is content", () => {
    storeState.filesLoaded = true
    const wrapper = mountAssembled("- [a](inbox/a.md)")

    expect(wrapper.find(".note-display").html()).toContain("inbox/a.md")
    expect(wrapper.find(".skeleton").exists()).toBe(false)
  })

  it("never claims the repo is private or inaccessible, signed in or not", () => {
    for (const logged of [false, true]) {
      isLogged.value = logged
      for (const loadError of [null, "auth", "network"] as const) {
        for (const filesLoaded of [false, true]) {
          storeState.loadError = loadError
          storeState.filesError = loadError
          storeState.filesLoaded = filesLoaded
          const wrapper = mountAssembled("")
          expect(wrapper.text()).not.toContain("private")
          expect(wrapper.text()).not.toContain("not accessible")
          wrapper.unmount()
        }
      }
    }
  })
})

describe("FluxNote with the README", () => {
  beforeEach(reset)

  it("still says a missing README's repo is private when signed out", () => {
    storeState.readme = null
    storeState.loadError = "auth"
    const wrapper = mount(FluxNote, { props: { user: "alice", repo: "notes" } })

    expect(wrapper.text()).toContain("This repository is private")
  })
})
