import type { MarkdownItTabData, MarkdownItTabInfo } from "@mdit/plugin-tab"
import { tab } from "@mdit/plugin-tab"
import { fromHighlighter } from "@shikijs/markdown-it/core"
import markdownItKatex from "@vscode/markdown-it-katex"
import GithubSlugger from "github-slugger"
import MarkdownIt, { type RendererRule } from "markdown-it"
import markdownItAnchor from "markdown-it-anchor"
import blockEmbedPlugin from "markdown-it-block-embed"
import markdownItCheckbox from "markdown-it-checkbox"
import MarkdownItGitHubAlerts from "markdown-it-github-alerts"
import markdownItIframe from "markdown-it-iframe"
import { createHighlighterCore, type HighlighterCore } from "shiki/core"
import { createOnigurumaEngine } from "shiki/engine/oniguruma"
import type {
  DynamicImportLanguageRegistration,
  LanguageRegistration
} from "shiki/types"
import { Ref, ref, toValue } from "vue"

import { PRELOADED_SHIKI_LANGUAGES } from "@/constants/shiki-languages"
import { data } from "@/data/data"
import { DataType } from "@/data/DataType.enum"
import type { TikzCache } from "@/data/models/TikzCache"
import alloyGrammar from "@/utils/alloy.tmLanguage.json"
import {
  decodeBase64ToUTF8,
  encodeUTF8ToBase64
} from "@/utils/decodeBase64ToUTF8"
import { fenceRenderer } from "@/utils/markdown/fenceRenderer"
import { html5Media } from "@/utils/markdown/markdown-html5-media"
import { markdownItComments } from "@/utils/markdown/markdown-it-comments"
import { markdownItEpisode } from "@/utils/markdown/markdown-it-episode"
import { markdownItHtml } from "@/utils/markdown/markdown-it-html"
import { markdownItInstruments } from "@/utils/markdown/markdown-it-instruments"
import { markdownItRecording } from "@/utils/markdown/markdown-it-recording"
import { markdownItTablerIcons } from "@/utils/markdown/markdown-it-tabler-icons"
import { renderFallback } from "@/utils/markdown/renderFallback"

const TIKZ_BUNDLE_URL =
  "https://cdn.jsdelivr.net/gh/artisticat1/obsidian-tikzjax@0.5.2/tikzjax.js"
const TIKZ_STYLES_URL =
  "https://cdn.jsdelivr.net/gh/artisticat1/obsidian-tikzjax@0.5.2/styles.css"
const TIKZ_RENDER_TIMEOUT_MS = 30000

const markdownItMermaidExtractor = fenceRenderer(
  "mermaid",
  (content, md) =>
    `<pre class="mermaid" data-mermaid-source="${encodeUTF8ToBase64(content.trim())}">\n${md.utils.escapeHtml(content.trim())}\n</pre>\n`
)

/**
 * Placeholder `runTikz` picks up, from raw TikZ source. Shared by the fenced
 * `tikz` block and standalone `.tikz` files, so both render identically.
 */
export const tikzPlaceholder = (source: string): string =>
  `<pre class="tikz" data-tikz-source="${encodeUTF8ToBase64(source)}"><span class="tikz-loading">Rendering TikZ…</span></pre>`

const markdownItTikzExtractor = fenceRenderer(
  "tikz",
  (content) => `${tikzPlaceholder(content)}\n`
)

const markdownItMacroplanExtractor = fenceRenderer(
  "macroplan",
  (content) =>
    `<div class="macroplan-block" data-macroplan-source="${encodeUTF8ToBase64(content)}"><span class="macroplan-loading">Rendering macroplan…</span></div>\n`
)

const slugger = new GithubSlugger()

let tabGroupCounter = 0
let currentTabGroup = 0
let currentTabActiveSet = false

const md = new MarkdownIt({
  typographer: true,
  quotes: ["«\xA0", "\xA0»", "‹\xA0", "\xA0›"]
})
  .use(markdownItComments)
  .use(markdownItHtml)
  .use(markdownItMermaidExtractor)
  .use(markdownItTikzExtractor)
  .use(markdownItMacroplanExtractor)
  .use(markdownItInstruments)
  .use(html5Media)
  // After html5Media: it installs the image tokenizer, and markdownItRecording
  // captures whatever image renderer is in place when it runs.
  .use(markdownItRecording)
  .use(markdownItEpisode)
  .use(blockEmbedPlugin, {
    youtube: {
      width: "100%",
      height: 300
    }
  })
  .use(markdownItCheckbox)
  .use(markdownItKatex)
  .use(markdownItIframe, {
    width: "100%"
  })
  .use(MarkdownItGitHubAlerts)
  .use(markdownItTablerIcons)
  .use(tab, {
    name: "tabs",
    openRenderer: (info: MarkdownItTabInfo) => {
      currentTabGroup = ++tabGroupCounter
      currentTabActiveSet = info.active >= 0
      return '<div class="tabs tabs-box">\n'
    },
    closeRenderer: () => "</div>\n",
    tabOpenRenderer: (data: MarkdownItTabData) => {
      const isChecked =
        data.isActive || (!currentTabActiveSet && data.index === 0)
      const checked = isChecked ? " checked" : ""
      const title = data.title.replace(/"/g, "&quot;")
      return `<input type="radio" name="md-tabs-${currentTabGroup}" class="tab" aria-label="${title}"${checked}>\n<div class="tab-content bg-base-100 border-base-300 rounded-box p-2">\n`
    },
    tabCloseRenderer: () => "</div>\n"
  })
  .use(markdownItAnchor, {
    slugify: (s: string) => slugger.slug(s)
  })

let shikiPromise: Promise<void> | null = null
const shikiReady = ref(false)
// Bumped whenever a grammar lands, so notes rendered with a plain-text
// fallback re-render highlighted.
const shikiLanguagesVersion = ref(0)
let highlighter: HighlighterCore | null = null
let bundledLanguages: Record<string, DynamicImportLanguageRegistration> = {}
const languageLoads = new Map<string, Promise<void>>()

const FENCE_LANGUAGE = /^ {0,3}(?:`{3,}|~{3,})[ \t]*([^\s`{]+)/gm

/**
 * The highlighter starts with the PRELOADED_SHIKI_LANGUAGES grammars; any
 * other fence language is fetched the first time a note uses it, so the full
 * catalogue is never downloaded nor precached up front.
 */
export const useShiki = (): Promise<void> => {
  if (!shikiPromise) {
    shikiPromise = import("shiki/langs")
      .then((langs) => {
        bundledLanguages = langs.bundledLanguages
        return createHighlighterCore({
          themes: [
            import("@shikijs/themes/vitesse-light"),
            import("@shikijs/themes/vitesse-black")
          ],
          langs: [
            ...PRELOADED_SHIKI_LANGUAGES.map((lang) => bundledLanguages[lang]()),
            {
              ...alloyGrammar,
              name: "alloy",
              aliases: ["als"]
            } as unknown as LanguageRegistration
          ],
          engine: createOnigurumaEngine(import("shiki/wasm"))
        })
      })
      .then((core) => {
        highlighter = core
        // `fromHighlighter` is typed for the bundled highlighter rather than a
        // core one; both expose the same `codeToHtml` it calls.
        md.use(
          fromHighlighter(core as Parameters<typeof fromHighlighter>[0], {
            themes: {
              light: "vitesse-light",
              dark: "vitesse-black"
            }
          })
        )
        // The plugin's own `fallbackLanguage` checks a snapshot of the loaded
        // grammars taken at setup, so it would keep grammars loaded later on
        // plain text. Fall back against the live list instead: a fence whose
        // grammar is not loaded yet renders as plain code rather than throwing
        // the whole note into its raw-text fallback.
        const highlight = md.options.highlight!
        md.options.highlight = (code, lang, attrs) => {
          const id = lang.toLowerCase()
          const loaded = core.getLoadedLanguages().includes(id)
          return highlight(code, loaded ? id : "text", attrs)
        }
        shikiReady.value = true
      })
  }
  return shikiPromise
}

const loadLanguage = (core: HighlighterCore, lang: string): Promise<void> => {
  const pending = languageLoads.get(lang)
  if (pending) return pending
  const load = core
    .loadLanguage(bundledLanguages[lang]())
    .then(() => {
      shikiLanguagesVersion.value++
    })
    .catch((error) => console.error(`shiki: ${lang} grammar failed`, error))
  languageLoads.set(lang, load)
  return load
}

/**
 * Fetch the grammars of every fence language in `content` that the
 * highlighter has not loaded yet. Languages shiki has no grammar for keep
 * rendering as plain code.
 */
const loadFenceLanguages = async (content: string): Promise<void> => {
  const core = highlighter
  if (!core) return
  const loaded = core.getLoadedLanguages()
  const missing = [
    ...new Set(
      [...content.matchAll(FENCE_LANGUAGE)].map(([, lang]) =>
        lang.toLowerCase()
      )
    )
  ].filter(
    (lang) => Object.hasOwn(bundledLanguages, lang) && !loaded.includes(lang)
  )
  await Promise.all(missing.map((lang) => loadLanguage(core, lang)))
}

/**
 * Render every mermaid block through pele, which parses mermaid syntax but
 * lays out and paints the svg itself — themed from the `--pele-*` custom
 * properties in `app.css` instead of a baked-in palette. Imported on demand so
 * notes without a diagram never download the renderer.
 */
export const runMermaid = async (querySelector: string): Promise<void> => {
  const blocks = Array.from(
    document.querySelectorAll<HTMLElement>(querySelector)
  )
  if (blocks.length === 0) return

  const { mount } = await import("pele")

  blocks.forEach((block) => {
    const encoded = block.dataset.mermaidSource
    const source = encoded ? decodeBase64ToUTF8(encoded) : block.textContent
    if (!source) return

    mount(block, source, {
      onError: (error) => {
        block.textContent = String(error)
      }
    })
  })
}

let tikzBundlePromise: Promise<void> | null = null
let tikzStylesPromise: Promise<void> | null = null
let domPurifyPromise: Promise<typeof import("dompurify")> | null = null

const ensureTikzBundle = (): Promise<void> => {
  if (tikzBundlePromise) return tikzBundlePromise

  tikzBundlePromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById("tikzjax-bundle")
    if (existing) {
      resolve()
      return
    }
    const script = document.createElement("script")
    script.id = "tikzjax-bundle"
    script.src = TIKZ_BUNDLE_URL
    script.async = true
    script.crossOrigin = "anonymous"
    script.addEventListener("load", () => resolve())
    script.addEventListener("error", () => {
      tikzBundlePromise = null
      reject(new Error("Failed to load TikZ engine"))
    })
    document.head.appendChild(script)
  })

  return tikzBundlePromise
}

const ensureTikzStyles = (): Promise<void> => {
  if (tikzStylesPromise) return tikzStylesPromise

  tikzStylesPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById("tikzjax-styles")
    if (existing) {
      resolve()
      return
    }
    const link = document.createElement("link")
    link.id = "tikzjax-styles"
    link.rel = "stylesheet"
    link.href = TIKZ_STYLES_URL
    link.crossOrigin = "anonymous"
    link.addEventListener("load", () => resolve())
    link.addEventListener("error", () => {
      tikzStylesPromise = null
      reject(new Error("Failed to load TikZ font styles"))
    })
    document.head.appendChild(link)
  })

  return tikzStylesPromise
}

const ensureDomPurify = (): Promise<typeof import("dompurify")> => {
  if (!domPurifyPromise) domPurifyPromise = import("dompurify")
  return domPurifyPromise
}

const sha256Hex = async (text: string): Promise<string> => {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  )
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

const sanitizeSvg = async (svg: string): Promise<string> => {
  const DOMPurify = (await ensureDomPurify()).default
  return DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true }
  })
}

const tidyTikzSource = (s: string): string =>
  s
    .replaceAll("&nbsp;", "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line)
    .join("\n")

const renderTikzError = (err: unknown, source: string): string => {
  const msg = err instanceof Error ? err.message : String(err)
  return (
    `<div class="tikz-error"><strong>TikZ error</strong>` +
    `<pre>${md.utils.escapeHtml(msg)}</pre>` +
    `<details><summary>source</summary>` +
    `<pre>${md.utils.escapeHtml(source)}</pre></details></div>`
  )
}

const renderOneTikzBlock = (
  el: HTMLElement,
  source: string
): Promise<string> => {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      el.removeEventListener("tikzjax-load-finished", handler)
      reject(new Error("TikZ render timed out"))
    }, TIKZ_RENDER_TIMEOUT_MS)

    const handler = (e: Event) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      el.removeEventListener("tikzjax-load-finished", handler)
      const target = e.target as Element | null
      if (!target) {
        reject(new Error("TikZ produced no output"))
        return
      }
      resolve(target.outerHTML)
    }

    el.addEventListener("tikzjax-load-finished", handler)

    while (el.firstChild) el.removeChild(el.firstChild)
    const script = document.createElement("script")
    script.type = "text/tikz"
    script.textContent = source
    el.appendChild(script)
  })
}

export const runTikz = async (querySelector: string): Promise<void> => {
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>(querySelector)
  )
  if (elements.length === 0) return

  void ensureTikzStyles().catch(() => undefined)

  await Promise.all(
    elements.map(async (el) => {
      if (el.dataset.tikzRendered) return
      el.dataset.tikzRendered = "pending"

      const encoded = el.dataset.tikzSource
      if (!encoded) {
        el.dataset.tikzRendered = "error"
        return
      }

      const source = tidyTikzSource(decodeBase64ToUTF8(encoded))

      let hash: string
      try {
        hash = await sha256Hex(source)
      } catch (err) {
        el.innerHTML = renderTikzError(err, source)
        el.dataset.tikzRendered = "error"
        return
      }

      const cacheId = `${DataType.TikzCache}-${hash}`
      const cached = await data.get<DataType.TikzCache, TikzCache>(cacheId)
      if (cached?.svg) {
        el.innerHTML = cached.svg
        el.dataset.tikzRendered = "true"
        return
      }

      try {
        await ensureTikzBundle()
        const rawSvg = await renderOneTikzBlock(el, source)
        const sanitized = await sanitizeSvg(rawSvg)
        el.innerHTML = sanitized
        el.dataset.tikzRendered = "true"
        void data.add<DataType.TikzCache>({
          _id: cacheId,
          $type: DataType.TikzCache,
          svg: sanitized
        } as TikzCache)
      } catch (err) {
        el.innerHTML = renderTikzError(err, source)
        el.dataset.tikzRendered = "error"
      }
    })
  )
}

const rules: Record<string, RendererRule> = {
  table_open: () =>
    '<div class="overflow-x-auto"><table class="table table-zebra">',
  table_close: () => "</table></div>"
}

md.renderer.rules = { ...md.renderer.rules, ...rules }

const stripFrontmatter = (content: string): string => {
  const match = content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  return match ? content.slice(match[0].length) : content
}

const renderMarkdown = (content: string, env?: Record<string, unknown>) => {
  // Track Shiki readiness so reactive consumers (e.g. the `content`
  // computed in useFile) re-render once `useShiki()` mutates the
  // singleton `md` — otherwise the first render on page load stays
  // unhighlighted because nothing else invalidates the computed.
  if (content.includes("```")) {
    void shikiReady.value
    void shikiLanguagesVersion.value
    void loadFenceLanguages(content)
  }
  slugger.reset()
  try {
    return env ? md.render(content, env) : md.render(content)
  } catch (error) {
    // Never let a plugin failure blank the note or dump a raw error —
    // degrade to the note's raw text.
    console.error("markdown render failed", error)
    return renderFallback(content)
  }
}

/**
 * A whole `.tikz` file rendered as the diagram it describes — the same output
 * a fenced ```tikz block produces, so a diagram can live in its own file and
 * still be embedded from a note.
 */
export const renderTikzFile = (rawContent: string): string =>
  tikzPlaceholder(rawContent)

export const renderCodeFile = async ({
  rawContent,
  lang,
  filename
}: {
  rawContent: string
  lang: string | null
  filename?: string
}): Promise<string> => {
  await useShiki()
  if (lang !== null) await loadFenceLanguages(`\`\`\`${lang}`)
  const heading = filename ? `# ${filename}\n\n` : ""
  // Drop the trailing newline so the final empty line isn't numbered.
  const lines = rawContent.replace(/\n$/, "").split("\n")
  // Sized gutter so line numbers stay right-aligned past 3 digits.
  const wrapper = `<div class="code-file" style="--line-number-width:${String(lines.length).length}ch">`
  if (lang !== null) {
    const rendered = renderMarkdown(
      `${heading}\`\`\`\`${lang}\n${lines.join("\n")}\n\`\`\`\``
    )
    // Shiki always appends an empty line span; drop it so it isn't numbered.
    return `${wrapper}${rendered.replace('\n<span class="line"></span></code>', "</code>")}</div>`
  }
  // Mirror Shiki's per-line spans so the line-number CSS applies uniformly.
  const code = lines
    .map((line) => `<span class="line">${md.utils.escapeHtml(line)}</span>`)
    .join("\n")
  return `${wrapper}${renderMarkdown(heading)}<pre><code>${code}</code></pre></div>`
}

export const markdownBuilder = (defaultPrefix?: Ref<string> | string) => {
  const getRawContent = (content: string) => decodeBase64ToUTF8(content)
  const renderFromUTF8 = (content: string, prefix?: string) => {
    return content
      ? renderMarkdown(stripFrontmatter(content), {
          docId: defaultPrefix ? toValue(defaultPrefix) : (prefix ?? "")
        })
      : ""
  }

  return {
    toHTML: (content: string) =>
      content ? renderMarkdown(stripFrontmatter(content)) : "",
    render: (content: string, prefix?: string) =>
      renderFromUTF8(decodeBase64ToUTF8(content), prefix),
    renderFromUTF8,
    getRawContent
  }
}
