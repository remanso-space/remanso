import { flushPromises, mount } from "@vue/test-utils"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/utils/copyLink", () => ({ copyLink: vi.fn() }))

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

    await wrapper
      .find('[data-feed="recordings"] .action-copy')
      .trigger("click")
    expect(copyLink).toHaveBeenCalledWith(
      `https://api.remanso.space/${did}/recordings.rss`,
      "Recordings feed"
    )
  })
})
