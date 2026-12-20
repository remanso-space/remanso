// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthor: vi.fn(async () => ({ handle: "jean.example", pds: "https://x" })),
  getAuthors: vi.fn(async () => new Map())
}))
vi.mock("@/modules/atproto/getAuthorProfile", () => ({
  getAuthorProfile: vi.fn(async () => ({}))
}))
vi.mock("@/modules/atproto/getAuthorStats", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAuthorStats: vi.fn(async () => null)
}))
vi.mock("@/components/HwTopNav.vue", () => ({
  default: { template: "<nav><slot /></nav>" }
}))
vi.mock("@/components/ProfileModal.vue", () => ({
  default: { template: "<div />" }
}))
vi.mock("@/components/FollowAuthorFeeds.vue", () => ({
  default: { template: "<div />" }
}))
// The real list hangs its loading on v-infinite-scroll, which jsdom cannot
// drive; this one hands the test the same onLoadMore the view passes down.
vi.mock("@/components/PublicNoteList.vue", () => ({
  default: {
    props: ["notes", "canLoadMore", "onLoadMore"],
    template:
      '<ul class="public-note-list"><li v-for="n in notes" :key="n.rkey">{{ n.title }}</li></ul>'
  }
}))

import PublicNoteList from "@/components/PublicNoteList.vue"
import { getAuthor } from "@/modules/atproto/getAuthor"
import { getAuthorProfile } from "@/modules/atproto/getAuthorProfile"
import { getAuthorStats } from "@/modules/atproto/getAuthorStats"

import PublicNoteListByDidView from "./PublicNoteListByDidView.vue"

const page = (rkeys: string[], cursor?: string) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({
      notes: rkeys.map((rkey) => ({ did: "did:plc:a", rkey, title: rkey })),
      cursor
    })
  }) as Response

const loadMore = (wrapper: ReturnType<typeof mount>) =>
  (
    wrapper
      .findComponent(PublicNoteList)
      .props("onLoadMore") as () => Promise<void>
  )()

describe("PublicNoteListByDidView", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.mocked(getAuthor).mockImplementation(async () => ({
      handle: "jean.example",
      pds: "https://x"
    }))
    vi.mocked(getAuthorProfile).mockResolvedValue({})
    vi.mocked(getAuthorStats).mockResolvedValue(null)
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  it("keeps the same list element while the next page loads", async () => {
    fetchMock.mockResolvedValueOnce(page(["a", "b"], "c1"))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "a" }
    })
    await loadMore(wrapper)
    await flushPromises()
    const list = wrapper.find("ul.public-note-list").element

    let resolveNext: (r: Response) => void = () => {}
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((r) => {
        resolveNext = r
      })
    )
    const pending = loadMore(wrapper)
    await flushPromises()

    expect(wrapper.find("ul.public-note-list").element).toBe(list)
    expect(wrapper.find(".skeleton-list").exists()).toBe(false)

    resolveNext(page(["c"]))
    await pending
    await flushPromises()

    expect(wrapper.find("ul.public-note-list").element).toBe(list)
    expect(wrapper.findAll("li")).toHaveLength(3)
  })

  it("shows a skeleton only while the first page is in flight", async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "a" }
    })
    loadMore(wrapper)
    await flushPromises()

    expect(wrapper.find(".skeleton-list").exists()).toBe(true)
  })

  it("offers to try again when the fetch fails", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "a" }
    })
    await loadMore(wrapper)
    await flushPromises()

    expect(wrapper.text()).toContain(
      "Couldn't load public notes. Check your connection."
    )
    const retry = wrapper.find("button.retry")
    expect(retry.text()).toBe("Try again")

    fetchMock.mockResolvedValueOnce(page(["a"]))
    await retry.trigger("click")
    await flushPromises()

    expect(wrapper.text()).not.toContain("Couldn't load public notes.")
    expect(wrapper.findAll("li")).toHaveLength(1)
  })

  it("lists the notes of the author a handle names", async () => {
    vi.mocked(getAuthor).mockImplementation(async (identifier) =>
      identifier === "jean.example" || identifier === "did:plc:jean"
        ? { did: "did:plc:jean", handle: "jean.example", pds: "https://x" }
        : null
    )
    fetchMock.mockResolvedValueOnce(page(["a"]))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "jean.example" }
    })
    await flushPromises()
    await loadMore(wrapper)
    await flushPromises()

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.remanso.space/did:plc:jean/notes?sort=publishedAt&order=desc"
    )
    expect(wrapper.findAll("li")).toHaveLength(1)
  })

  it("says so when a handle names nobody, and lists no one else's notes", async () => {
    vi.mocked(getAuthor).mockResolvedValue(null)
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "nobody.example" }
    })
    await flushPromises()

    expect(wrapper.text()).toContain(
      "No Remanso author goes by nobody.example."
    )
    expect(wrapper.findComponent(PublicNoteList).exists()).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("says so when the author has published nothing", async () => {
    fetchMock.mockResolvedValueOnce(page([]))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "a" }
    })
    await loadMore(wrapper)
    await flushPromises()

    expect(wrapper.text()).toContain("No published notes yet.")
  })

  it("introduces the author with their avatar, name, handle and bio", async () => {
    vi.mocked(getAuthorProfile).mockResolvedValue({
      displayName: "Jean",
      avatar: "https://cdn.example/a.jpg",
      description: "Notes on software.",
      banner: "https://cdn.example/b.jpg"
    })
    vi.mocked(getAuthorStats).mockResolvedValue({
      notes: 42,
      firstPublishedAt: "2025-03-02T00:00:00Z"
    })
    fetchMock.mockReturnValue(new Promise(() => {}))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "a" }
    })
    await flushPromises()

    expect(wrapper.find("img.masthead-avatar").attributes("src")).toBe(
      "https://cdn.example/a.jpg"
    )
    expect(wrapper.find("h1").text()).toBe("Jean")
    expect(wrapper.find(".masthead-handle").text()).toBe("@jean.example")
    expect(wrapper.find(".masthead-bio").text()).toBe("Notes on software.")
    expect(wrapper.find(".masthead-stats").text()).toBe(
      "42 notes, writing since March 2025"
    )
    expect(wrapper.find("img.masthead-banner").attributes("src")).toBe(
      "https://cdn.example/b.jpg"
    )
  })

  it("falls back to the handle and an initial without a profile", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const wrapper = mount(PublicNoteListByDidView, {
      props: { shortDid: "a" }
    })
    await flushPromises()

    expect(wrapper.find("h1").text()).toBe("jean.example")
    expect(wrapper.find(".masthead-handle").exists()).toBe(false)
    expect(wrapper.find(".masthead-initial").text()).toBe("J")
    expect(wrapper.find(".masthead-stats").exists()).toBe(false)
    expect(wrapper.find(".masthead-banner").exists()).toBe(false)
  })
})
