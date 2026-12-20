// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { pauseOtherMediaOnPlay } from "./pauseOtherMedia"

const media = (tag: "audio" | "video") => {
  const element = document.createElement(tag)
  document.body.append(element)
  return element
}

const playing = (element: HTMLMediaElement) => {
  Object.defineProperty(element, "paused", { value: false, configurable: true })
  element.dispatchEvent(new Event("play"))
}

describe("pauseOtherMediaOnPlay", () => {
  let stop: () => void
  let pause: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    pause = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {})
    stop = pauseOtherMediaOnPlay(document)
  })

  afterEach(() => {
    stop()
    pause.mockRestore()
    document.body.innerHTML = ""
  })

  it("pauses the audio already playing when another one starts", () => {
    const first = media("audio")
    const second = media("audio")

    playing(first)
    playing(second)

    expect(pause.mock.contexts).toEqual([first])
  })

  it("pauses a video when audio starts, and audio when a video starts", () => {
    const video = media("video")
    const audio = media("audio")

    playing(video)
    playing(audio)
    playing(video)

    expect(pause.mock.contexts).toEqual([video, audio])
  })

  it("leaves paused media alone", () => {
    media("audio")

    playing(media("audio"))

    expect(pause).not.toHaveBeenCalled()
  })

  it("stops listening once removed", () => {
    playing(media("audio"))
    stop()

    playing(media("audio"))

    expect(pause).not.toHaveBeenCalled()
  })
})
