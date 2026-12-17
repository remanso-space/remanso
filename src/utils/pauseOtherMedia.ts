/**
 * Starting any audio or video pauses whatever else was playing, so two players
 * never talk over each other. `play` does not bubble, hence the capture
 * listener on the document: most players come from v-html and have no Vue hook.
 */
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

  root.addEventListener("play", onPlay, true)
  return () => root.removeEventListener("play", onPlay, true)
}
