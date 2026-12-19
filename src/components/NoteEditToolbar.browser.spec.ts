import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-vue"
import { h } from "vue"

import NoteEditToolbar from "./NoteEditToolbar.vue"

const renderAt = (width: number, canAttachAudio = true) =>
  render({
    render: () =>
      h("div", { style: `width: ${width}px` }, [
        h(NoteEditToolbar, { canAttachAudio, busy: false, dirty: true })
      ])
  })

const lastToolRight = () => {
  const buttons = document.querySelectorAll<HTMLElement>(".tools .btn")
  return buttons[buttons.length - 1].getBoundingClientRect().right
}
const commitLeft = () =>
  document.querySelector<HTMLElement>(".commit")!.getBoundingClientRect().left

// A stacked pane is narrow on a wide screen: the viewport is wide here so
// only the toolbar's own width can drive the labels.
describe("NoteEditToolbar in a narrow pane", () => {
  it("keeps the labels when they fit", async () => {
    await page.viewport(1200, 800)
    renderAt(900)

    await expect.element(page.getByText("Record")).toBeVisible()
    expect(lastToolRight()).toBeLessThan(commitLeft())
  })

  it("drops the labels rather than slide tools under the commit button", async () => {
    await page.viewport(1200, 800)
    renderAt(420)

    await expect.element(page.getByText("Record")).not.toBeVisible()
    await expect.element(page.getByText("Save")).toBeVisible()
    expect(lastToolRight()).toBeLessThan(commitLeft())
  })
})
