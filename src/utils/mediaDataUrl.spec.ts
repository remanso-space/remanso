import { describe, expect, it } from "vitest"

import { mediaMimeType, toMediaDataUrl } from "./mediaDataUrl"

describe("mediaMimeType", () => {
  it("maps an svg to the svg mime type", () => {
    expect(mediaMimeType("docs/assets/typo.svg")).toBe("image/svg+xml")
  })

  it("maps the common raster extensions", () => {
    expect(mediaMimeType("a.png")).toBe("image/png")
    expect(mediaMimeType("a.jpg")).toBe("image/jpeg")
    expect(mediaMimeType("a.jpeg")).toBe("image/jpeg")
    expect(mediaMimeType("a.gif")).toBe("image/gif")
    expect(mediaMimeType("a.webp")).toBe("image/webp")
    expect(mediaMimeType("a.m4a")).toBe("audio/mp4")
    expect(mediaMimeType("a.mp3")).toBe("audio/mpeg")
    expect(mediaMimeType("a.mp4")).toBe("video/mp4")
  })

  it("ignores the extension case", () => {
    expect(mediaMimeType("LOGO.SVG")).toBe("image/svg+xml")
  })

  it("falls back to jpeg for an unknown extension", () => {
    expect(mediaMimeType("a.unknown")).toBe("image/jpeg")
    expect(mediaMimeType("noextension")).toBe("image/jpeg")
  })
})

describe("toMediaDataUrl", () => {
  it("builds a data url with the mime type of the path", () => {
    expect(toMediaDataUrl("docs/assets/typo.svg", "PHN2Zy8+")).toBe(
      "data:image/svg+xml;charset=utf-8;base64,PHN2Zy8+"
    )
  })

  it("strips the whitespace github wraps the base64 payload with", () => {
    expect(toMediaDataUrl("a.png", "AAAA\nBBBB\n")).toBe(
      "data:image/png;charset=utf-8;base64,AAAABBBB"
    )
  })
})
