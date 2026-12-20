// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils"
import { describe, expect, it, vi } from "vitest"

import QuoteForm from "./QuoteForm.vue"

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

const subject = async (
  props: Partial<{
    content: string
    initialText: string
    ignoredClipboardText: string
    readClipboard: () => Promise<string>
    busy: boolean
    cancellable: boolean
  }> = {}
) => {
  const wrapper = mount(QuoteForm, {
    attachTo: document.body,
    props: {
      content: FICHE,
      readClipboard: vi.fn(async () => ""),
      ...props
    }
  })
  await flushPromises()
  return wrapper
}

const passage = (wrapper: Awaited<ReturnType<typeof subject>>) =>
  (wrapper.find('textarea[name="passage"]').element as HTMLTextAreaElement)
    .value

const becomeVisible = async () => {
  Object.defineProperty(document, "visibilityState", {
    value: "visible",
    configurable: true
  })
  document.dispatchEvent(new Event("visibilitychange"))
  await flushPromises()
}

describe("QuoteForm", () => {
  it("emits the formatted block with the chosen chapter", async () => {
    const wrapper = await subject({ initialText: "Le passage." })

    await wrapper.find('select[name="chapter"]').setValue(0)
    await wrapper.find('input[name="page"]').setValue("42")
    await wrapper.find('textarea[name="thought"]').setValue("Ma pensée.")
    await wrapper.find("form").trigger("submit")

    expect(wrapper.emitted("add")?.[0]).toEqual([
      {
        block: "> Le passage.\n> — p. 42\n\nMa pensée.",
        chapterIndex: 0,
        passage: "Le passage."
      }
    ])
    wrapper.unmount()
  })

  it("defaults to the last chapter before the references block", async () => {
    const wrapper = await subject({ initialText: "Le passage." })

    await wrapper.find("form").trigger("submit")

    expect(wrapper.emitted("add")?.[0]?.[0]).toMatchObject({ chapterIndex: 1 })
    wrapper.unmount()
  })

  it("moves to the new default chapter when the note changes", async () => {
    const wrapper = await subject({ initialText: "Le passage.", content: "" })

    await wrapper.setProps({ content: FICHE })
    await wrapper.find("form").trigger("submit")

    expect(wrapper.emitted("add")?.[0]?.[0]).toMatchObject({ chapterIndex: 1 })
    wrapper.unmount()
  })

  it("hides the chapter choice in a note without headings", async () => {
    const wrapper = await subject({ content: "Just notes.\n" })

    expect(wrapper.find('select[name="chapter"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it("disables Add while the passage is blank or a save is running", async () => {
    const blank = await subject({ initialText: "  " })
    const busy = await subject({ initialText: "Le passage.", busy: true })

    for (const wrapper of [blank, busy]) {
      const add = wrapper.find('button[type="submit"]')
      expect(add.attributes("disabled")).toBeDefined()
      await wrapper.find("form").trigger("submit")
      expect(wrapper.emitted("add")).toBeUndefined()
      wrapper.unmount()
    }
  })

  it("fills an empty passage from the clipboard on opening", async () => {
    const wrapper = await subject({
      readClipboard: vi.fn(async () => "  Copié depuis Lens.  ")
    })

    expect(passage(wrapper)).toBe("Copié depuis Lens.")
    wrapper.unmount()
  })

  it("keeps the shared text over the clipboard", async () => {
    const readClipboard = vi.fn(async () => "Autre chose.")
    const wrapper = await subject({ initialText: "Partagé.", readClipboard })

    expect(readClipboard).not.toHaveBeenCalled()
    expect(passage(wrapper)).toBe("Partagé.")
    wrapper.unmount()
  })

  it("ignores the passage that was just added", async () => {
    const wrapper = await subject({
      ignoredClipboardText: "Déjà ajouté.",
      readClipboard: vi.fn(async () => "Déjà ajouté.")
    })

    expect(passage(wrapper)).toBe("")
    wrapper.unmount()
  })

  it("fills an empty passage when the page comes back", async () => {
    const readClipboard = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("")
      .mockResolvedValueOnce("Retour de Lens.")
    const wrapper = await subject({ readClipboard })

    await becomeVisible()

    expect(passage(wrapper)).toBe("Retour de Lens.")
    wrapper.unmount()
  })

  it("leaves a typed passage alone when the page comes back", async () => {
    const readClipboard = vi.fn(async () => "")
    const wrapper = await subject({ readClipboard })
    await wrapper.find('textarea[name="passage"]').setValue("Tapé à la main.")
    readClipboard.mockClear()

    await becomeVisible()

    expect(readClipboard).not.toHaveBeenCalled()
    expect(passage(wrapper)).toBe("Tapé à la main.")
    wrapper.unmount()
  })

  it("survives a refused clipboard", async () => {
    const wrapper = await subject({
      readClipboard: vi.fn(async () => {
        throw new DOMException("denied", "NotAllowedError")
      })
    })

    expect(passage(wrapper)).toBe("")
    wrapper.unmount()
  })

  it("offers Cancel only when cancellable", async () => {
    const plain = await subject()
    const cancellable = await subject({ cancellable: true })

    expect(plain.text()).not.toContain("Cancel")
    await cancellable.find("button.btn-ghost").trigger("click")
    expect(cancellable.emitted("cancel")).toHaveLength(1)
    plain.unmount()
    cancellable.unmount()
  })
})
