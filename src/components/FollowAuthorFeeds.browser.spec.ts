import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-vue"
import { h } from "vue"

import FollowAuthorFeeds from "./FollowAuthorFeeds.vue"

vi.mock("vue-atproto-login", async () => {
  const { ref } = await import("vue")
  return {
    useAtprotoLogin: () => ({
      did: ref(""),
      displayName: ref(null),
      getSession: async () => null
    })
  }
})

const DID = "did:plc:4m3kouplb7s7xozjd3whinvl"

// The view's header, reduced to what positions the panel: relative, padded, with
// a note list under it that the panel has to cover.
const mountInHeader = () =>
  render({
    render: () =>
      h("main", { style: "padding: 0 1rem" }, [
        h(
          "div",
          {
            class: "probe-header",
            style:
              "position: relative; margin-top: 1rem; display: flex; justify-content: space-between; align-items: center"
          },
          [
            h("span", "home"),
            h("h1", { style: "flex: 1; text-align: center" }, "apoena.dev"),
            h(FollowAuthorFeeds, { did: DID, handle: "apoena.dev" })
          ]
        ),
        h(
          "ul",
          Array.from({ length: 6 }, (_, i) =>
            h(
              "li",
              { style: "font-size: 1.5rem; padding: 1rem 0" },
              `Note ${i}`
            )
          )
        )
      ])
  })

const open = async () => {
  await page
    .getByRole("button", { name: "Subscribe to @apoena.dev in a reader" })
    .click()
  await expect
    .element(page.getByText("Recordings", { exact: true }))
    .toBeVisible()
  await document.fonts.ready
}

describe("FollowAuthorFeeds in a real browser", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ recordings: [{ rkey: "r" }] })
      }))
    )
  })

  afterEach(() => {
    document.documentElement.dataset.theme = "remanso"
  })

  it("spans the header on a phone, so no list shows beside it", async () => {
    await page.viewport(360, 800)
    mountInHeader()
    await open()

    const header = document
      .querySelector(".probe-header")!
      .getBoundingClientRect()
    const panel = document
      .querySelector(".feeds-panel")!
      .getBoundingClientRect()
    expect(Math.round(panel.left)).toBe(Math.round(header.left))
    expect(Math.round(panel.right)).toBe(Math.round(header.right))
  })

  it("stays anchored to the icon on a wide screen", async () => {
    await page.viewport(1440, 900)
    mountInHeader()
    await open()

    const header = document
      .querySelector(".probe-header")!
      .getBoundingClientRect()
    const panel = document
      .querySelector(".feeds-panel")!
      .getBoundingClientRect()
    expect(Math.round(panel.right)).toBe(Math.round(header.right))
    expect(panel.width).toBeLessThan(400)
  })

  it("lifts the panel off a dark page", async () => {
    document.documentElement.dataset.theme = "remanso-nuit"
    await page.viewport(360, 800)
    mountInHeader()
    await open()

    const panelBg = getComputedStyle(
      document.querySelector(".feeds-panel")!
    ).backgroundColor
    const pageBg = getComputedStyle(document.documentElement).getPropertyValue(
      "--color-base-100"
    )
    expect(panelBg).not.toBe(pageBg.trim())
    expect(panelBg).not.toBe("rgba(0, 0, 0, 0)")
  })

  it.skipIf(import.meta.env.VITEST_CI)(
    "looks like the reference on a dark phone",
    async () => {
      document.documentElement.dataset.theme = "remanso-nuit"
      document.body.style.background = "var(--color-base-100)"
      await page.viewport(360, 800)
      mountInHeader()
      await open()

      await expect(page.elementLocator(document.body)).toMatchScreenshot(
        "follow-feeds-dark-phone"
      )
    }
  )
})
