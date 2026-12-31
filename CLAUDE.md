# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Remanso is a Vue 3 + TypeScript web app that displays markdown notes from GitHub repositories with Zettelkasten-style backlinks. Users access notes via `https://remanso.space/{user}/{repo}`. Also supports decentralized public notes via ATProto (Bluesky) at `/notes/:did/:rkey`. Supports both public repos (direct access) and private repos (GitHub OAuth).

## Commands

```bash
pnpm dev              # Start development server
pnpm build            # Production build
pnpm test             # Vitest unit suite (jsdom, src/**/*.spec.ts)
pnpm test:browser     # Vitest browser mode (firefox, src/**/*.browser.spec.ts)
pnpm browser:install  # One-off: install the firefox the browser suite needs
pnpm lint             # ESLint with auto-fix
pnpm types            # TypeScript type-check
```

Run a single test file: `pnpm test src/modules/repo/services/resolvePath.spec.ts`

### Browser-mode tests

`*.browser.spec.ts` files run in a real headless firefox (Vitest browser mode +
Playwright, config in `vitest.browser.config.mts`), so they carry things jsdom
cannot: computed CSS from Tailwind/DaisyUI variables, pele's measured diagram layout,
IndexedDB and Workers (PouchDB runs unmocked), real media elements, and
screenshot comparisons through `toMatchScreenshot`.

- `pnpm browser:install` once per machine, and again after a playwright bump.
  The dev container already ships firefox and its libraries, so there it is a
  no-op; a machine without firefox's libraries needs
  `pnpm exec playwright install --with-deps firefox` (root).
- Reference screenshots live in `__screenshots__/` next to the spec and are
  committed. They only hold on the machine that took them (font rendering), so
  CI skips the pixel comparisons and runs the behaviour; regenerate with
  `pnpm test:browser:update` and review the diff.
- Write a browser spec only for what needs a browser. Everything else stays in
  the jsdom suite, which is far faster.

## Architecture

### Tech Stack

- **Vue 3** (3.5) with Composition API, **Pinia** for state, **Vue Router**
- **Vite 7** build tool, **TypeScript** strict mode
- **Tailwind CSS v4** + **DaisyUI v5** for styling (PostCSS plugin approach, not tailwind.config.js)
- **valibot** for runtime type validation
- **PouchDB** (IndexedDB) for local persistence
- **Octokit** for GitHub API integration
- **markdown-it** with plugins (KaTeX, Shikiji, checkboxes, GitHub alerts) and
  **pele** for mermaid diagrams

### Styling

Tailwind v4 uses the modern CSS-based config in `src/styles/app.css`:

- `@import "tailwindcss"` instead of directives
- DaisyUI configured via `@plugin 'daisyui' { themes: retro --default, coffee --prefersdark; }`
- `@tailwindcss/typography` for prose styling

**Accent color**: never use the raw DaisyUI accent (`text-accent` / `var(--color-accent)`) for text or icons — on some themes it has too little contrast (e.g. cmyk's light yellow on white). Always use `--link-accent` (defined in `src/styles/app.css`): it re-pins the accent's lightness per light/dark scheme so contrast is always readable. Use `color: var(--link-accent)` in styles or the `text-(--link-accent)` utility in templates.

### Icons

Use [Tabler icons](https://tabler.io/icons) for every icon. Paste the outline SVG inline and keep `stroke="currentColor"` so it inherits color from its parent (accent-colored icons get `--link-accent` from their parent, see Styling above).

### Directory Structure

```sh
src/
├── views/           # Page components (FluxNoteView, FleetingNotes, etc.)
├── components/      # Reusable UI components
├── modules/         # Feature domains
│   ├── note/        # Note models, hooks, caching
│   ├── repo/        # GitHub repo integration (Pinia store, Octokit service)
│   ├── user/        # Authentication, user settings
│   ├── card/        # Spaced repetition
│   ├── history/     # Edit history tracking
│   └── atproto/     # ATProto/Bluesky integration (DID resolution, blob URLs)
├── hooks/           # Composition hooks (useMarkdown, useBacklinks, useGitHubContent, etc.)
├── data/            # PouchDB wrapper and data models
├── utils/           # Utilities including custom markdown-it plugins
├── locales/         # i18n (English/French)
└── bus/             # Event buses for inter-component communication
```

### Key Routes

- `/` - Home
- `/:user/:repo` - Main note view (FluxNoteView) with stacked notes
- `/:user/:repo/inbox|draft|todo|history` - Specialized note views
- `/notes` - Public note list (ATProto-based)
- `/notes/:did/:rkey` - Single public note view

### Key Files

- `src/router/router.ts` - Route definitions
- `src/modules/repo/store/userRepo.store.ts` - Central Pinia store for repo/file state
- `src/modules/repo/services/octo.ts` - Octokit wrapper for GitHub API
- `src/hooks/useMarkdown.hook.ts` - Markdown rendering with all plugins
- `src/data/data.ts` - PouchDB database wrapper

### Spaced repetition cards

Cards are markdown files under `_cards/` in the notes repo, each written as
`front ___ back ___ references`. Review state (level, next date, needs-review)
lives in PouchDB for speed, under ids scoped by `owner/repo/path`, and is
mirrored to the reader's private space `space.remanso.cards` on their PDS
(`cardReviewSpace.ts`, one `space.remanso.cardReview` record per Card, keyed by
the SHA-256 of `owner/repo/path`), so a session started on one device continues
on another, whatever the reader's rights on the repo. Conflicts resolve per card
on `updatedAt`, last answer wins. Without an ATProto session holding the Cards
scope the state stays on the device. `.remanso.cards.json`, where the state
used to be committed, is read once per repo as a migration source and never
written.

### Reading quotes

Google Lens reads the page; Remanso only receives text. Copy a passage in Lens,
then open the Quote app shortcut (manifest `shortcuts`), or share text to the
PWA (`share_target`). Both land on `/quote` (`QuoteView`), which reads the
clipboard, opens on the latest note quoted into (localStorage
`remanso.quoteTargets`, repo and note changeable), and commits the quote
directly through the contents API; Home links to it once a note has been quoted
into. On a note, the Quote button (next to Edit, and in the edit toolbar) opens
the same form (`QuoteForm`) in `QuoteSheet`. `insertQuote` places
the quote at the end of the chosen chapter, always before the references block
(the last `---` followed by a Références/References line). The note picker
(`fuzzyNoteSearch`) matches Paths accent-insensitively, words in any order.

### Pororoca

Remanso connects to Pororoca (the podcast and article reader that keeps its
Subscriptions under `space.remanso.feed.*`) only through standard feeds and links:

- `api.remanso.space/{did}/notes.atom` and `/{did}/recordings.rss` (served by
  remanso-jetstream) are offered on `/pub/:shortDid` by `FollowAuthorFeeds`,
  which links to Pororoca's `pororoca.remanso.space/find?url=…`. That link opens
  Find on the Android App when installed (App Link), and on the web App otherwise.
- The feeds' titles and descriptions come from the author's public
  `space.remanso.publication` record (rkey `self`), edited from "Edit feed titles"
  on their own `/pub` page. Feeds link back to `/pub/<handle>`, which the view
  resolves to a DID.
- `![Title](https://…/episode.mp3#t=12:34 "Show")` cites a moment of an Episode
  (`markdown-it-episode`); `#t=12:34,15:00` cites a clip, and
  `![Title](https://…/episode.mp3 "Show")` plays the whole Episode, with no
  time shown (nor for `#t=0:00`). A `#t=` fragment or a show name makes it an
  Episode: without either,
  `![](song.mp3)` stays a plain html5Media player.

### Patterns

- All components use Composition API (`<script setup lang="ts">`)
- Custom hooks encapsulate feature logic (`use*.hook.ts` or `use*.ts`)
- Event buses (`noteEventBus`, `backlinkEventBus`) for cross-component communication
- Path alias: `@` maps to `src/`
