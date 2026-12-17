import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { pauseOtherEpisodesOnPlay } from "./pauseOtherEpisodes"

const citation = () => {
  const wrapper = document.createElement("span")
  wrapper.className = "episode-citation"
  const audio = document.createElement("audio")
  wrapper.append(audio)
  document.body.append(wrapper)
  return audio
}

const playing = (audio: HTMLAudioElement) => {
  Object.defineProperty(audio, "paused", { value: false, configurable: true })
  audio.dispatchEvent(new Event("play"))
}

describe("pauseOtherEpisodesOnPlay", () => {
  let stop: () => void
  let pause: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    pause = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {})
    stop = pauseOtherEpisodesOnPlay(document)
  })

  afterEach(() => {
    stop()
    pause.mockRestore()
    document.body.innerHTML = ""
  })

  it("pauses the citation already playing when another one starts", () => {
    const first = citation()
    const second = citation()

    playing(first)
    playing(second)

    expect(pause.mock.contexts).toEqual([first])
  })

  it("leaves other audio on the page alone", () => {
    const recording = document.createElement("audio")
    document.body.append(recording)
    Object.defineProperty(recording, "paused", { value: false })

    playing(citation())

    expect(pause).not.toHaveBeenCalled()
  })

  it("stops listening once removed", () => {
    const first = citation()
    playing(first)
    stop()

    playing(citation())

    expect(pause).not.toHaveBeenCalled()
  })
})
