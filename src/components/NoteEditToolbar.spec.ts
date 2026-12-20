// @vitest-environment jsdom
import { mount } from "@vue/test-utils"
import { describe, expect, it } from "vitest"

import NoteEditToolbar from "@/components/NoteEditToolbar.vue"

const subject = (
  props: Partial<{ canAttachAudio: boolean; busy: boolean; dirty: boolean }>
) =>
  mount(NoteEditToolbar, {
    props: { canAttachAudio: true, busy: false, dirty: true, ...props }
  })

/** Fires a change on a hidden input as though the user picked `file`. */
const pickFile = (input: HTMLInputElement, file: File) => {
  Object.defineProperty(input, "files", { value: [file], configurable: true })
  input.dispatchEvent(new Event("change"))
}

describe("NoteEditToolbar", () => {
  it("offers image, youtube, quote, audio, record and save when audio is available", () => {
    expect(subject({}).findAll("button")).toHaveLength(6)
  })

  // Audio only makes sense on a published note with an ATProto session; image
  // and YouTube embeds always apply.
  it("drops both audio actions when audio is unavailable", () => {
    const buttons = subject({ canAttachAudio: false }).findAll("button")

    expect(buttons).toHaveLength(4)
    expect(buttons[0].attributes("title")).toMatch(/image/i)
    expect(buttons[1].attributes("title")).toMatch(/youtube/i)
    expect(buttons[2].attributes("title")).toMatch(/quote/i)
    expect(buttons[3].attributes("title")).toMatch(/save/i)
  })

  // Saving sits with the other edit actions so it reads as part of editing,
  // not as a stray icon in the note's sidebar.
  it("emits save when the save button is clicked", async () => {
    const wrapper = subject({})

    await wrapper.find('button[title^="Save"]').trigger("click")

    expect(wrapper.emitted("save")).toHaveLength(1)
  })

  // Leaving edit mode with nothing changed commits nothing, so the button must
  // not promise a save it will not make.
  it("reads as Done, not Save, while the note has no changes", () => {
    const commit = subject({ dirty: false }).findAll("button").at(-1)!

    expect(commit.text()).toBe("Done")
    expect(commit.attributes("title")).not.toMatch(/save/i)
  })

  it("is the filled primary action once there are changes to save", () => {
    const commit = subject({ dirty: true }).findAll("button").at(-1)!

    expect(commit.text()).toBe("Save")
    expect(commit.classes()).toContain("btn-primary")
    expect(commit.classes()).not.toContain("btn-outline")
  })

  it("emits youtube when the embed button is clicked", async () => {
    const wrapper = subject({})

    await wrapper.findAll("button")[1].trigger("click")

    expect(wrapper.emitted("youtube")).toHaveLength(1)
  })

  it("emits the picked image file", async () => {
    const wrapper = subject({})
    const file = new File(["x"], "cat.png", { type: "image/png" })

    pickFile(
      wrapper.find('input[accept="image/*"]').element as HTMLInputElement,
      file
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted("image")?.[0]).toEqual([file])
  })

  it("emits the picked audio file", async () => {
    const wrapper = subject({})
    const file = new File(["x"], "take.m4a", { type: "audio/mp4" })

    pickFile(
      wrapper.find('input[accept="audio/*"]').element as HTMLInputElement,
      file
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted("audio")?.[0]).toEqual([file])
  })

  // Without clearing, picking the same file twice fires no second change event.
  it("clears the input so the same file can be picked again", async () => {
    const wrapper = subject({})
    const input = wrapper.find('input[accept="image/*"]')
      .element as HTMLInputElement

    pickFile(input, new File(["x"], "cat.png", { type: "image/png" }))
    await wrapper.vm.$nextTick()

    expect(input.value).toBe("")
  })

  it("emits quote when the quote button is clicked", async () => {
    const wrapper = subject({})

    await wrapper.find('button[title^="Quote"]').trigger("click")

    expect(wrapper.emitted("quote")).toHaveLength(1)
  })

  it("disables the quote button while an upload is in flight", () => {
    const quote = subject({ busy: true }).find('button[title^="Quote"]')

    expect(quote.attributes("disabled")).toBeDefined()
  })

  it("asks to open the recorder rather than emitting a file", async () => {
    const wrapper = subject({})

    await wrapper.find('button[title="Record audio"]').trigger("click")

    expect(wrapper.emitted("record")).toHaveLength(1)
  })

  it("disables every action while an upload is in flight", () => {
    const buttons = subject({ busy: true }).findAll("button")

    expect(buttons.every((b) => b.attributes("disabled") !== undefined)).toBe(
      true
    )
  })
})
