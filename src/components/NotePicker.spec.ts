// @vitest-environment jsdom
import { mount } from "@vue/test-utils"
import { describe, expect, it } from "vitest"

import { searchNotes } from "@/utils/fuzzyNoteSearch"

import NotePicker from "./NotePicker.vue"

const PATHS = [
  "README.md",
  "capital/notes.md",
  "fiches/Le Capital au XXIe siècle.md",
  "fiches/L'Étranger.md",
  "fiches/La-Peste.md"
]

const subject = (recent: string[] = []) =>
  mount(NotePicker, { props: { paths: PATHS, recent } })

const titles = (wrapper: ReturnType<typeof subject>) =>
  wrapper.findAll(".result .title").map((t) => t.text())

describe("NotePicker", () => {
  it("lists the Capital fiche first for `capi xxi`", async () => {
    const wrapper = subject()

    await wrapper.find("input").setValue("capi xxi")

    expect(titles(wrapper)[0]).toBe("Le Capital au XXIe siècle")
    expect(wrapper.find(".result .folder").text()).toBe("fiches")
  })

  it("shows the recently quoted notes that still exist on an empty query", () => {
    const wrapper = subject(["fiches/La-Peste.md", "gone.md"])

    expect(wrapper.text()).toContain("Recently quoted")
    expect(titles(wrapper)).toEqual(["La Peste"])
  })

  it("shows nothing on an empty query without recent notes", () => {
    const wrapper = subject()

    expect(wrapper.findAll(".result")).toHaveLength(0)
    expect(wrapper.text()).not.toContain("Recently quoted")
  })

  it("says when nothing matches", async () => {
    const wrapper = subject()

    await wrapper.find("input").setValue("zzz")

    expect(wrapper.text()).toContain('No note matches "zzz"')
  })

  it("picks the highlighted row on Enter, moved with the arrows", async () => {
    const wrapper = subject()
    const input = wrapper.find("input")

    await input.setValue("fiches")
    await input.trigger("keydown", { key: "ArrowDown" })
    await input.trigger("keydown", { key: "Enter" })

    const second = wrapper.findAll(".result")[1]
    expect(second.classes()).toContain("highlighted")
    expect(wrapper.emitted("pick")?.[0]).toEqual([
      searchNotes(PATHS, "fiches")[1]
    ])
  })

  it("picks the first result on Enter straight away", async () => {
    const wrapper = subject()
    const input = wrapper.find("input")

    await input.setValue("etranger")
    await input.trigger("keydown", { key: "Enter" })

    expect(wrapper.emitted("pick")?.[0]).toEqual(["fiches/L'Étranger.md"])
  })

  it("picks a row on click", async () => {
    const wrapper = subject(["fiches/La-Peste.md"])

    await wrapper.find(".result").trigger("click")

    expect(wrapper.emitted("pick")?.[0]).toEqual(["fiches/La-Peste.md"])
  })
})
