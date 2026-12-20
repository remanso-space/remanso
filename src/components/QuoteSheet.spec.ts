// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { beforeAll, describe, expect, it, vi } from "vitest"

import QuoteSheet from "./QuoteSheet.vue"

const subject = (open: boolean) =>
  mount(QuoteSheet, {
    attachTo: document.body,
    props: {
      content: "## Chapitre 1\n\nUn.\n",
      readClipboard: vi.fn(async () => "Le passage."),
      open,
      "onUpdate:open": vi.fn()
    }
  })

describe("QuoteSheet", () => {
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

  it("mounts the form only while open", async () => {
    const wrapper = subject(false)
    expect(wrapper.find("form.quote-form").exists()).toBe(false)

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(wrapper.find("dialog").attributes("open")).toBeDefined()
    expect(wrapper.find("form.quote-form").exists()).toBe(true)
    wrapper.unmount()
  })

  it("opens when mounted already open", async () => {
    const wrapper = subject(true)
    await flushPromises()

    expect(wrapper.find("dialog").attributes("open")).toBeDefined()
    wrapper.unmount()
  })

  it("passes the added quote on and closes", async () => {
    const wrapper = subject(true)
    await flushPromises()

    await wrapper.find("form.quote-form").trigger("submit")

    expect(wrapper.emitted("add")?.[0]?.[0]).toMatchObject({
      block: "> Le passage.",
      chapterIndex: 0
    })
    expect(wrapper.emitted("update:open")?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it("closes on Cancel", async () => {
    const wrapper = subject(true)
    await flushPromises()

    await wrapper.find("form.quote-form button.btn-ghost").trigger("click")

    expect(wrapper.emitted("update:open")?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
