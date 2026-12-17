const EPISODE_AUDIO = ".episode-citation audio"

/**
 * Starting one episode citation pauses the others, so two moments cited in a
 * note never play over each other. `play` does not bubble, hence the capture
 * listener on the document: citations come from v-html and have no Vue hook.
 */
export const pauseOtherEpisodesOnPlay = (root: Document): (() => void) => {
  const onPlay = (event: Event) => {
    const started = event.target
    if (!(started instanceof HTMLMediaElement)) return
    if (!started.matches(EPISODE_AUDIO)) return

    for (const audio of root.querySelectorAll<HTMLMediaElement>(
      EPISODE_AUDIO
    )) {
      if (audio !== started && !audio.paused) audio.pause()
    }
  }

  root.addEventListener("play", onPlay, true)
  return () => root.removeEventListener("play", onPlay, true)
}
