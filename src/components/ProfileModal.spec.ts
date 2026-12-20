// @vitest-environment jsdom
import { mount, RouterLinkStub } from "@vue/test-utils"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ref } from "vue"

const viewer = {
  did: ref<string | null>(null),
  handle: ref<string | null>(null),
  displayName: ref<string | null>(null)
}
vi.mock("vue-atproto-login", () => ({ useAtprotoLogin: () => viewer }))
const github = {
  accessToken: ref<string | null>(null),
  username: ref<string | null>(null)
}
vi.mock("@/hooks/useGitHubLogin.hook", () => ({
  useGitHubLogin: () => github
}))
vi.mock("@/components/SignInAtproto.vue", () => ({ default: { template: "<div />" } }))
vi.mock("@/components/SignInGithub.vue", () => ({
  default: { template: "<div class='sign-in-github' />" }
}))
vi.mock("./FeedTitlesDialog.vue", () => ({
  default: {
    props: ["open", "did", "name", "handle"],
    template: "<div class='titles-dialog' :data-open='open' />"
  }
}))

import ProfileModal from "./ProfileModal.vue"

const did = "did:plc:abcdefghijklmnopqrstuvwx"

const mountModal = () =>
  mount(ProfileModal, { global: { stubs: { RouterLink: RouterLinkStub } } })

describe("ProfileModal", () => {
  afterEach(() => {
    viewer.did.value = null
    viewer.handle.value = null
    github.accessToken.value = null
    github.username.value = null
  })

  it("offers GitHub sign-in, and no repos link, while signed out", () => {
    const wrapper = mountModal()
    expect(wrapper.find(".sign-in-github").exists()).toBe(true)
    expect(wrapper.find(".profile-modal-repos").exists()).toBe(false)
  })

  it("shows the GitHub account instead of sign-in once connected", () => {
    github.accessToken.value = "token"
    github.username.value = "jean"
    const wrapper = mountModal()
    expect(wrapper.find(".sign-in-github").exists()).toBe(false)
    expect(wrapper.find(".profile-modal-identity").text()).toBe("jean")
    expect(wrapper.find(".profile-modal-repos").exists()).toBe(true)
  })

  it("offers nothing about publishing while signed out of Bluesky", () => {
    const wrapper = mountModal()
    expect(wrapper.find(".profile-modal-pub").exists()).toBe(false)
    expect(wrapper.find(".titles-dialog").exists()).toBe(false)
  })

  it("links to the author's public notes by handle", () => {
    viewer.did.value = did
    viewer.handle.value = "jean.example"
    const wrapper = mountModal()

    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find((l) => l.text().includes("public notes"))
    expect(link?.props("to")).toEqual({
      name: "PublicNoteListByDidView",
      params: { shortDid: "jean.example" }
    })
  })

  it("falls back to the short DID without a handle", () => {
    viewer.did.value = did
    const wrapper = mountModal()

    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find((l) => l.text().includes("public notes"))
    expect(link?.props("to")).toEqual({
      name: "PublicNoteListByDidView",
      params: { shortDid: "abcdefghijklmnopqrstuvwx" }
    })
  })

  it("opens the feed titles dialog", async () => {
    viewer.did.value = did
    const wrapper = mountModal()

    expect(wrapper.find(".titles-dialog").attributes("data-open")).toBe("false")
    await wrapper.find(".profile-modal-edit-titles").trigger("click")
    expect(wrapper.find(".titles-dialog").attributes("data-open")).toBe("true")
  })
})
