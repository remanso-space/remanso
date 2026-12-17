export const pauseOtherMediaOnPlay = (root: Document): (() => void) => {
  const onPlay = (event: Event) => {
    const started = event.target
    if (!(started instanceof HTMLMediaElement)) return

    for (const media of root.querySelectorAll<HTMLMediaElement>(
      "audio, video"
    )) {
      if (media !== started && !media.paused) media.pause()
    }
  }

  // `play` does not bubble: only a capture listener sees it from the document.
  root.addEventListener("play", onPlay, true)
  return () => root.removeEventListener("play", onPlay, true)
}
