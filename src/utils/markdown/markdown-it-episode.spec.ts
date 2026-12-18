import MarkdownIt from "markdown-it"
import { describe, expect, it } from "vitest"

import { html5Media } from "@/utils/markdown/markdown-html5-media"
import {
  markdownItEpisode,
  parseEpisodeMoment,
  parseMediaTime
} from "@/utils/markdown/markdown-it-episode"
import { markdownItRecording } from "@/utils/markdown/markdown-it-recording"

const render = (src: string) =>
  new MarkdownIt()
    .use(html5Media)
    .use(markdownItRecording)
    .use(markdownItEpisode)
    .render(src)

describe("parseMediaTime", () => {
  it.each([
    ["754", 754],
    ["754.5", 754.5],
    ["12:34", 754],
    ["1:02:03", 3723],
    ["npt:12:34", 754]
  ])("reads %s as %d seconds", (raw, seconds) => {
    expect(parseMediaTime(raw)).toBe(seconds)
  })

  it.each(["", "12:75", "abc", "-3"])("refuses %j", (raw) => {
    expect(parseMediaTime(raw)).toBeNull()
  })
})

describe("parseEpisodeMoment", () => {
  it("keeps the query string and drops the fragment", () => {
    expect(
      parseEpisodeMoment("https://cdn.example.com/ep?id=42#t=12:34,15:00")
    ).toEqual({
      audioUrl: "https://cdn.example.com/ep?id=42",
      start: 754,
      end: 900
    })
  })

  it("ignores audio without a time, other schemes and backwards clips", () => {
    expect(parseEpisodeMoment("https://x.example/ep.mp3")).toBeNull()
    expect(parseEpisodeMoment("javascript:alert(1)#t=1")).toBeNull()
    expect(parseEpisodeMoment("https://x.example/ep.mp3#t=10,5")).toBeNull()
  })
})

describe("markdownItEpisode", () => {
  it("renders a cited moment with its show and a player that starts there", () => {
    const html = render(
      '![Why we sleep](https://cdn.example.com/ep42.mp3#t=12:34 "Science Friday")'
    )

    expect(html).toContain('class="episode-citation"')
    expect(html).toContain('<span class="episode-title">Why we sleep</span>')
    expect(html).toContain('<span class="episode-show">Science Friday</span>')
    expect(html).toContain('<span class="episode-moment">from 12:34</span>')
    expect(html).toContain('src="https://cdn.example.com/ep42.mp3#t=754"')
    expect(html).not.toContain("<img")
  })

  it("loads the player's metadata so it shows the cited time and the length before play", () => {
    const html = render("![Ep](https://cdn.example.com/ep42.mp3#t=12:34)")

    expect(html).toContain('preload="metadata"')
  })

  it("plays a clip between two times", () => {
    const html = render("![Clip](https://cdn.example.com/ep#t=1:02:03,1:03:00)")

    expect(html).toContain("1:02:03–1:03:00")
    expect(html).toContain('src="https://cdn.example.com/ep#t=3723,3780"')
  })

  it("escapes the title and the show", () => {
    const html = render(
      '![<b>x</b>](https://cdn.example.com/ep.mp3#t=1 "a \\"quoted\\" show")'
    )

    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;")
    expect(html).not.toContain("<b>x</b>")
  })

  it("renders audio with a show as an Episode from the start", () => {
    const html = render(
      '![Why we sleep](https://cdn.example.com/ep42.mp3 "Science Friday")'
    )

    expect(html).toContain('class="episode-citation"')
    expect(html).toContain('<span class="episode-title">Why we sleep</span>')
    expect(html).toContain('<span class="episode-show">Science Friday</span>')
    expect(html).not.toContain("episode-moment")
    expect(html).toContain('aria-label="Why we sleep"')
    expect(html).toContain('src="https://cdn.example.com/ep42.mp3"')
    expect(html).not.toContain("html5-audio-player")
  })

  it("shows no time for a moment cited from 0:00", () => {
    const html = render('![Ep](https://cdn.example.com/ep42.mp3#t=0:00 "Show")')

    expect(html).toContain('class="episode-citation"')
    expect(html).not.toContain("episode-moment")
    expect(html).not.toContain("from 0:00")
  })

  it("keeps the time of a clip that starts at 0:00", () => {
    const html = render("![Ep](https://cdn.example.com/ep42.mp3#t=0,1:00)")

    expect(html).toContain('<span class="episode-moment">0:00–1:00</span>')
  })

  it("keeps audio without a show as a plain player", () => {
    const html = render("![Languishing](https://cdn.example.com/ep42.mp3)")

    expect(html).toContain("html5-audio-player")
    expect(html).not.toContain("episode-citation")
  })

  it("leaves plain audio, images and recordings to their own renderers", () => {
    expect(render("![](song.mp3)")).toContain("<audio")
    expect(render("![](song.mp3)")).not.toContain("episode-citation")
    expect(render("![cat](https://x.example/cat.png)")).toContain("<img")
    expect(
      render("![a](at://did:plc:abc/space.remanso.recording/3xyz)")
    ).toContain("recording-block")
  })
})
