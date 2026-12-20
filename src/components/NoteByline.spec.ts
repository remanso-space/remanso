// @vitest-environment jsdom
import { mount, RouterLinkStub } from "@vue/test-utils"
import { describe, expect, it } from "vitest"

import NoteByline from "./NoteByline.vue"

const mountByline = (props: InstanceType<typeof NoteByline>["$props"]) =>
  mount(NoteByline, {
    props,
    global: { stubs: { "router-link": RouterLinkStub } }
  })

describe("NoteByline", () => {
  it("shows the avatar and display name, links to the handle, then the date", () => {
    const wrapper = mountByline({
      did: "did:plc:jean",
      handle: "jean.example",
      profile: { displayName: "Jean", avatar: "https://cdn.example/a.jpg" },
      date: "2026-08-08T00:00:00.000Z"
    })

    expect(wrapper.findComponent(RouterLinkStub).props("to")).toEqual({
      name: "PublicNoteListByDidView",
      params: { shortDid: "jean.example" }
    })
    expect(wrapper.find("a").attributes("title")).toBe("@jean.example")
    expect(wrapper.find("img.avatar").attributes("src")).toBe(
      "https://cdn.example/a.jpg"
    )
    expect(wrapper.find(".name").text()).toBe("Jean")
    expect(wrapper.find("time").attributes("datetime")).toBe("2026-08-08")
    expect(wrapper.text()).not.toContain("•")
  })

  it("falls back to the handle and its initial without a profile", () => {
    const wrapper = mountByline({ did: "did:plc:jean", handle: "jean.example" })

    expect(wrapper.find(".name").text()).toBe("jean.example")
    expect(wrapper.find(".avatar-initial").text()).toBe("J")
    expect(wrapper.find("time").exists()).toBe(false)
  })

  it("holds the place while the handle resolves", () => {
    const wrapper = mountByline({ did: "did:plc:jean", handle: "" })

    expect(wrapper.find("a").exists()).toBe(false)
    expect(wrapper.find(".skeleton").exists()).toBe(true)
  })
})
