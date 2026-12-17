import type { MarkdownIt } from "markdown-it"

import { formatDuration } from "@/utils/formatDuration"

export interface EpisodeMoment {
  audioUrl: string
  start: number
  end?: number
}

/**
 * A Media Fragments `npt` time: `754`, `754.5`, `12:34` or `1:02:03`, with an
 * optional `npt:` prefix. Null for anything else.
 */
export const parseMediaTime = (raw: string): number | null => {
  const value = raw.replace(/^npt:/, "")
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value)
  const match = value.match(/^(?:(\d+):)?([0-5]?\d):([0-5]\d(?:\.\d+)?)$/)
  if (!match) return null
  const [, hours, minutes, seconds] = match
  return Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds)
}

/**
 * An audio URL ending in `#t=start[,end]` is a moment in an Episode. The
 * fragment is what marks a citation: `![](song.mp3)` without one stays a plain
 * html5Media player.
 */
export const parseEpisodeMoment = (src: string): EpisodeMoment | null => {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return null
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null

  const time = url.hash
    .slice(1)
    .split("&")
    .find((param) => param.startsWith("t="))
  if (!time) return null

  const [rawStart, rawEnd] = decodeURIComponent(time.slice(2)).split(",")
  const start = rawStart ? parseMediaTime(rawStart) : 0
  if (start === null) return null
  const end = rawEnd ? parseMediaTime(rawEnd) : undefined
  if (end === null || (end !== undefined && end <= start)) return null

  url.hash = ""
  return { audioUrl: url.toString(), start, end }
}

const formatTime = (seconds: number) => formatDuration(seconds) ?? "0:00"

export const formatMoment = ({ start, end }: EpisodeMoment): string =>
  end === undefined
    ? `from ${formatTime(start)}`
    : `${formatTime(start)}–${formatTime(end)}`

// Tabler: headphones
const HEADPHONES_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 15a2 2 0 0 1 2 -2h1a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2h-1a2 2 0 0 1 -2 -2l0 -3"/><path d="M15 15a2 2 0 0 1 2 -2h1a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2h-1a2 2 0 0 1 -2 -2l0 -3"/><path d="M4 15v-3a8 8 0 0 1 16 0v3"/></svg>'

/**
 * Render `![Episode title](https://…/episode.mp3#t=12:34 "Show")` as a quoted
 * moment: the title, the show, the time, and a player that starts there (and
 * stops at the end of a `#t=12:34,15:00` clip). The browser seeks on its own;
 * the times are rewritten to plain seconds, the `#t=` form with the widest
 * browser support. `preload="metadata"` lets it do that before play: with
 * `none` the controls read 0:00 / 0:00 until the user presses play and waits
 * out the fetch and the seek.
 *
 * Like markdownItRecording, it overrides the image renderer: html5Media keys off
 * a trailing extension, which `#t=…` hides, so a citation arrives as an image.
 * Spans rather than a figure, because the image sits inside a paragraph.
 */
export const markdownItEpisode = (md: MarkdownIt): void => {
  const fallback =
    md.renderer.rules.image ??
    ((tokens, index, options, _env, self) =>
      self.renderToken(tokens, index, options))

  md.renderer.rules.image = (tokens, index, options, env, self) => {
    const token = tokens[index]
    const moment = parseEpisodeMoment(String(token.attrGet("src") ?? ""))
    if (!moment) return fallback(tokens, index, options, env, self)

    const escape = md.utils.escapeHtml
    const title = token.content?.trim() || "Episode"
    const show = String(token.attrGet("title") ?? "").trim()
    const when = formatMoment(moment)
    const fragment =
      moment.end === undefined
        ? `#t=${moment.start}`
        : `#t=${moment.start},${moment.end}`
    const audioUrl = escape(moment.audioUrl)

    return [
      `<span class="episode-citation" role="figure" aria-label="${escape(`${title}, ${when}`)}">`,
      `<span class="episode-caption">`,
      HEADPHONES_ICON,
      `<span class="episode-heading">`,
      `<span class="episode-title">${escape(title)}</span>`,
      show ? `<span class="episode-show">${escape(show)}</span>` : "",
      `</span>`,
      `<span class="episode-moment">${escape(when)}</span>`,
      `</span>`,
      `<audio controls preload="metadata" src="${audioUrl}${fragment}">`,
      `<a href="${audioUrl}">${escape(title)}</a>`,
      `</audio>`,
      `</span>`
    ].join("")
  }
}
