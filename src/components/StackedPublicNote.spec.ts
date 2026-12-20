// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createMemoryHistory, createRouter } from "vue-router"

import { getAuthor } from "@/modules/atproto/getAuthor"
import { resolveRecording } from "@/modules/atproto/resolveRecording"

import StackedPublicNote from "./StackedPublicNote.vue"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthor: vi.fn()
}))
vi.mock("@/modules/atproto/resolveRecording", () => ({
  resolveRecording: vi.fn()
}))
vi.mock("@/hooks/useMarkdownPostRender.hook", () => ({
  useMarkdownPostRender: vi.fn()
}))
vi.mock("@/utils/notif", () => ({
  confirmMessage: vi.fn(),
  errorMessage: vi.fn()
}))
vi.mock("@/data/data", () => ({
  data: {
    add: vi.fn(),
    update: vi.fn(),
    bulkUpdate: vi.fn(),
    remove: vi.fn(),
    get: vi.fn().mockResolvedValue(null),
    getOrCreate: vi.fn(),
    getAll: vi.fn().mockResolvedValue([])
  },
  generateId: vi.fn(() => "id")
}))

const SHORT_DID = "abc"
const DID = `did:plc:${SHORT_DID}`
const RKEY = "3xyz"

const mountNote = async (response: Partial<Response>) => {
  if (!vi.mocked(fetch).getMockImplementation()) {
    vi.mocked(fetch).mockResolvedValue(response as Response)
  }

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/notes/:shortDid/:rkey/:slug?",
        name: "PublicNoteView",
        component: { template: "<div />" }
      }
    ]
  })
  await router.push(`/notes/main/rkey`)
  await router.isReady()

  const wrapper = mount(StackedPublicNote, {
    props: { didrkey: `${SHORT_DID}-${RKEY}`, index: 1 },
    global: { plugins: [router] }
  })

  await flushPromises()
  await flushPromises()

  return wrapper
}

describe("StackedPublicNote", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn())
    vi.mocked(getAuthor).mockReset()
    vi.mocked(getAuthor).mockResolvedValue({
      handle: "jean.example",
      pds: "https://eurosky.social"
    })
    vi.mocked(resolveRecording).mockReset()
    vi.mocked(resolveRecording).mockResolvedValue(null)
  })

  it("says the note is no longer published when the record is gone", async () => {
    const wrapper = await mountNote({ ok: false, status: 404 })

    expect(wrapper.text()).toContain("This note is no longer published.")
    expect(wrapper.find(".skeleton").exists()).toBe(false)
  })

  it("renders the note's content when the record is there", async () => {
    const wrapper = await mountNote({
      ok: true,
      status: 200,
      json: async () => ({
        uri: `at://${DID}/space.remanso.note/${RKEY}`,
        cid: "bafyrei111",
        value: {
          $type: "space.remanso.note",
          title: "Ma",
          images: [],
          content: "Some stacked prose.\n",
          createdAt: "2026-05-12T10:00:00Z",
          publishedAt: "2026-05-12T10:00:00Z"
        }
      })
    })

    expect(wrapper.find(".note-content").text()).toContain(
      "Some stacked prose."
    )
    expect(wrapper.text()).not.toContain("no longer published")
    expect(wrapper.find(".skeleton").exists()).toBe(false)
  })

  it("says the note could not load when the fetch is rejected, then retries", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"))
    const wrapper = await mountNote({})

    expect(wrapper.text()).toContain("Couldn't load this note.")
    expect(wrapper.text()).not.toContain("no longer published")
    expect(wrapper.find(".skeleton").exists()).toBe(false)

    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        uri: `at://${DID}/space.remanso.note/${RKEY}`,
        cid: "bafyrei111",
        value: {
          $type: "space.remanso.note",
          title: "Ma",
          images: [],
          content: "Back online.\n",
          createdAt: "2026-05-12T10:00:00Z",
          publishedAt: "2026-05-12T10:00:00Z"
        }
      })
    } as Response)
    await wrapper.find("button.retry").trigger("click")
    await flushPromises()
    await flushPromises()

    expect(wrapper.find(".note-content").text()).toContain("Back online.")
    expect(wrapper.text()).not.toContain("Couldn't load this note.")
  })

  it("treats a server error as a failure to load, not a removal", async () => {
    const wrapper = await mountNote({ ok: false, status: 502 })

    expect(wrapper.text()).toContain("Couldn't load this note.")
    expect(wrapper.text()).not.toContain("no longer published")
  })

  it("says the note could not load when its author cannot be resolved", async () => {
    vi.mocked(getAuthor).mockResolvedValue(null)
    const wrapper = await mountNote({ ok: true, status: 200 })

    expect(wrapper.text()).toContain("Couldn't load this note.")
    expect(wrapper.find(".skeleton").exists()).toBe(false)
  })
})
