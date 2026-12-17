import { flushPromises, mount } from "@vue/test-utils"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"

vi.mock("@/utils/copyLink", () => ({ copyLink: vi.fn() }))
const viewer = {
  did: ref<string | null>(""),
  displayName: ref<string | null>(null)
}
vi.mock("vue-atproto-login", () => ({ useAtprotoLogin: () => viewer }))
vi.mock("./FeedTitlesDialog.vue", () => ({
  default: { props: ["open"], template: "<div class='titles-dialog' />" }
}))

import { copyLink } from "@/utils/copyLink"

import FollowAuthorFeeds from "./FollowAuthorFeeds.vue"

const did = "did:plc:abcdefghijklmnopqrstuvwx"

const stubRecordings = (recordings: unknown[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ recordings }) }))
  )

describe("FollowAuthorFeeds", () => {
  afterEach(() => {
    viewer.did.value = ""
    vi.unstubAllGlobals()
    vi.mocked(copyLink).mockReset()
  })

  it("offers the notes feed, and no recordings for an author without any", async () => {
    stubRecordings([])
    const wrapper = mount(FollowAuthorFeeds, {
      props: { did, handle: "jean.example" }
    })
    await flushPromises()

    expect(wrapper.find('[role="button"]').attributes("aria-label")).toBe(
      "Follow @jean.example in a reader"
    )
    expect(wrapper.find('[data-feed="notes"]').exists()).toBe(true)
    expect(wrapper.find('[data-feed="recordings"]').exists()).toBe(false)
    const open = wrapper.find('[data-feed="notes"] a')
    expect(open.attributes("href")).toBe(
      "https://pororoca.remanso.space/find?url=" +
        encodeURIComponent(`https://api.remanso.space/${did}/notes.atom`)
    )
  })

  it("adds the podcast feed once the author has a recording", async () => {
    stubRecordings([{ rkey: "r" }])
    const wrapper = mount(FollowAuthorFeeds, { props: { did } })
    await flushPromises()

    await wrapper.find('[data-feed="recordings"] .action-copy').trigger("click")
    expect(copyLink).toHaveBeenCalledWith(
      `https://api.remanso.space/${did}/recordings.rss`,
      "Recordings feed"
    )
  })

  it("lets only the author edit the feed titles", async () => {
    stubRecordings([])
    const visitor = mount(FollowAuthorFeeds, { props: { did } })
    await flushPromises()
    expect(visitor.find(".edit-titles").exists()).toBe(false)

    viewer.did.value = did
    const author = mount(FollowAuthorFeeds, { props: { did } })
    await flushPromises()
    await author.find(".edit-titles").trigger("click")
    expect(author.find(".titles-dialog").exists()).toBe(true)
  })
})
