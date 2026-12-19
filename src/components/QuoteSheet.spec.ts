import { flushPromises, mount } from "@vue/test-utils"
import { beforeAll, describe, expect, it, vi } from "vitest"

import QuoteSheet from "./QuoteSheet.vue"

const FICHE = [
  "## Chapitre 1",
  "",
  "Un.",
  "",
  "## Chapitre 2",
  "",
  "Deux.",
  "",
  "---",
  "",
  "## Références",
  ""
].join("\n")

const ANDROID =
  "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile"
const DESKTOP =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36"

const subject = async (
  props: Partial<{
    content: string
    initialText: string
    readClipboard: () => Promise<string>
    userAgent: string
  }> = {}
) => {
  const wrapper = mount(QuoteSheet, {
    attachTo: document.body,
    props: {
      content: FICHE,
      userAgent: DESKTOP,
      readClipboard: vi.fn(async () => ""),
      open: false,
      "onUpdate:open": vi.fn(),
      ...props
    }
  })
  await wrapper.setProps({ open: true })
  await flushPromises()
  return wrapper
}

const becomeVisible = async () => {
  Object.defineProperty(document, "visibilityState", {
    value: "visible",
    configurable: true
  })
  document.dispatchEvent(new Event("visibilitychange"))
  await flushPromises()
}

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

  it("emits the formatted block with the chosen chapter", async () => {
    const wrapper = await subject({ initialText: "Le passage." })

    await wrapper.find("#quote-chapter").setValue(0)
    await wrapper.find("#quote-page").setValue("42")
    await wrapper.find("#quote-thought").setValue("Ma pensée.")
    await wrapper.find("form.quote-sheet").trigger("submit")

    expect(wrapper.emitted("add")?.[0]).toEqual([
      {
        block: "> Le passage.\n> — p. 42\n\nMa pensée.",
        chapterIndex: 0
      }
    ])
    wrapper.unmount()
  })

  it("defaults to the last chapter before the references block", async () => {
    const wrapper = await subject({ initialText: "Le passage." })

    await wrapper.find("form.quote-sheet").trigger("submit")

    expect(wrapper.emitted("add")?.[0]).toEqual([
      { block: "> Le passage.", chapterIndex: 1 }
    ])
    wrapper.unmount()
  })

  it("hides the chapter choice in a note without headings", async () => {
    const wrapper = await subject({ content: "Just notes.\n" })

    expect(wrapper.find("#quote-chapter").exists()).toBe(false)
    wrapper.unmount()
  })

  it("disables Add while the passage is blank", async () => {
    const wrapper = await subject({ initialText: "  " })
    const add = wrapper.find('button[type="submit"].btn-primary')

    expect(add.attributes("disabled")).toBeDefined()

    await wrapper.find("form.quote-sheet").trigger("submit")
    expect(wrapper.emitted("add")).toBeUndefined()
    wrapper.unmount()
  })

  it("offers Scan with Lens on Android only", async () => {
    const android = await subject({ userAgent: ANDROID })
    const desktop = await subject({ userAgent: DESKTOP })

    expect(android.find("a.lens").attributes("href")).toContain(
      "package=com.google.ar.lens"
    )
    expect(desktop.find("a.lens").exists()).toBe(false)
    android.unmount()
    desktop.unmount()
  })

  it("fills an empty passage from the clipboard when the page comes back", async () => {
    const readClipboard = vi.fn(async () => "  Copié depuis Lens.  ")
    const wrapper = await subject({ readClipboard })

    await becomeVisible()

    expect(
      (wrapper.find("#quote-text").element as HTMLTextAreaElement).value
    ).toBe("Copié depuis Lens.")
    wrapper.unmount()
  })

  it("leaves a typed passage alone when the page comes back", async () => {
    const readClipboard = vi.fn(async () => "Autre chose.")
    const wrapper = await subject({ readClipboard })
    await wrapper.find("#quote-text").setValue("Tapé à la main.")

    await becomeVisible()

    expect(readClipboard).not.toHaveBeenCalled()
    expect(
      (wrapper.find("#quote-text").element as HTMLTextAreaElement).value
    ).toBe("Tapé à la main.")
    wrapper.unmount()
  })

  it("opens when mounted already open", async () => {
    const wrapper = mount(QuoteSheet, {
      attachTo: document.body,
      props: {
        content: FICHE,
        initialText: "Depuis le partage.",
        userAgent: DESKTOP,
        open: true
      }
    })
    await flushPromises()

    expect(wrapper.find("dialog").attributes("open")).toBeDefined()
    expect(
      (wrapper.find("#quote-text").element as HTMLTextAreaElement).value
    ).toBe("Depuis le partage.")
    wrapper.unmount()
  })

  it("does not read the clipboard while closed", async () => {
    const readClipboard = vi.fn(async () => "x")
    const wrapper = await subject({ readClipboard })
    await wrapper.setProps({ open: false })

    await becomeVisible()

    expect(readClipboard).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
