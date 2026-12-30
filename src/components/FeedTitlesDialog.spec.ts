// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const session = { did: "did:plc:me", fetchHandler: vi.fn() }
vi.mock("vue-atproto-login", () => ({
  useAtprotoLogin: () => ({ getSession: async () => session })
}))
vi.mock("@/modules/atproto/publication", async (original) => ({
  ...(await original<typeof import("@/modules/atproto/publication")>()),
  fetchPublication: vi.fn(),
  savePublication: vi.fn()
}))
vi.mock("@/utils/notif", () => ({ confirmMessage: vi.fn() }))

import {
  fetchPublication,
  savePublication
} from "@/modules/atproto/publication"
import { confirmMessage } from "@/utils/notif"

import FeedTitlesDialog from "./FeedTitlesDialog.vue"

const subject = () =>
  mount(FeedTitlesDialog, {
    props: {
      did: "did:plc:me",
      name: "Julien",
      handle: "apoena.dev",
      open: false,
      "onUpdate:open": vi.fn()
    }
  })

describe("FeedTitlesDialog", () => {
  beforeAll(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal ??= function (
      this: HTMLDialogElement
    ) {
      this.setAttribute("open", "")
    }
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute("open")
    }
  })

  beforeEach(() => {
    vi.mocked(fetchPublication).mockReset()
    vi.mocked(savePublication).mockReset()
  })

  it("loads the current titles on opening, with defaults as placeholders", async () => {
    vi.mocked(fetchPublication).mockResolvedValue({
      notes: { title: "Carnets" }
    })
    const wrapper = subject()
    await wrapper.setProps({ open: true })
    await flushPromises()

    const notesTitle = wrapper.find<HTMLInputElement>("#notes-title")
    expect(notesTitle.element.value).toBe("Carnets")
    expect(wrapper.find("#recordings-title").attributes("placeholder")).toBe(
      "Julien · Remanso recordings"
    )
    expect(wrapper.find("#notes-description").attributes("placeholder")).toBe(
      "Notes published on Remanso by @apoena.dev"
    )
  })

  it("saves through the signed-in session and closes", async () => {
    vi.mocked(fetchPublication).mockResolvedValue({})
    const wrapper = subject()
    await wrapper.setProps({ open: true })
    await flushPromises()

    await wrapper.find("#recordings-title").setValue("Voix")
    await wrapper.find("form.feed-titles").trigger("submit")
    await flushPromises()

    expect(savePublication).toHaveBeenCalledWith(
      session,
      expect.objectContaining({
        recordings: { title: "Voix", description: "" }
      })
    )
    expect(confirmMessage).toHaveBeenCalledWith("Feed titles saved")
    expect(wrapper.emitted("update:open")?.at(-1)).toEqual([false])
  })

  it("keeps the podcast category set in Studio when saving titles", async () => {
    vi.mocked(fetchPublication).mockResolvedValue({
      recordings: { title: "Voix", category: "Society & Culture" }
    })
    const wrapper = subject()
    await wrapper.setProps({ open: true })
    await flushPromises()

    await wrapper.find("#recordings-title").setValue("Conclusion ?")
    await wrapper.find("form.feed-titles").trigger("submit")
    await flushPromises()

    expect(savePublication).toHaveBeenCalledWith(
      session,
      expect.objectContaining({
        recordings: {
          title: "Conclusion ?",
          description: "",
          category: "Society & Culture"
        }
      })
    )
  })

  it("keeps the dialog open and says why when saving fails", async () => {
    vi.mocked(fetchPublication).mockResolvedValue({})
    vi.mocked(savePublication).mockRejectedValue(new Error("Token expired"))
    const wrapper = subject()
    await wrapper.setProps({ open: true })
    await flushPromises()

    await wrapper.find("form.feed-titles").trigger("submit")
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe(
      "Couldn't save: Token expired"
    )
    expect(wrapper.emitted("update:open")).toBeUndefined()
  })
})
