# Reading quotes into fiches de lecture

## Intent

While reading, a passage is worth quoting and thinking about. Today the
passage gets photographed and the photo never makes it into the fiche de
lecture: turning a noisy page photo into a clean quote is the step that never
happens. The goal is to make "passage in the book → quote + thought in the
right place of the fiche" a two-tap gesture.

What lands in the fiche is **text**, never the photo.

## Goals

- Get a passage of a printed page into a fiche as an editable quote, with the
  thought written right under it.
- Put it where the fiche expects it: inside the chapter being read, and always
  **before the references block**. Placement is what makes the feature usable;
  a quote appended after the references would not get used.
- Work from the phone with a book in the other hand.

## Non-goals

- No photo stored anywhere (not in the repo, not in PouchDB).
- No text recognition inside Remanso: Google Lens does the reading.

## Anti-goals

- A quote that lands after `Références` / `References`, or anywhere that
  needs moving by hand afterwards.
- A flow that needs more steps than opening the note editor and pasting.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Google Lens reads and selects the passage live (no picture taken); Remanso receives the text via clipboard or share target | Best recognition available, no photo kept, small build. Two apps. |
| B | Camera inside Remanso, recognize in the browser (Tesseract) or a cloud vision API, tap first/last word to keep the passage | One app, but in-browser recognition is clearly worse than Lens on curved pages and French typography; a cloud API needs a backend and costs money. Much bigger. |
| C | A now, B later | Kept as the fallback if the app hop still bothers after real use. |

A was picked: it fixes the missing step without competing with Lens on
recognition. Lens cannot hand text back to a web app, so the return trip is
the clipboard (or Android's share sheet when Lens offers it).

## The design

### Quote button and sheet

A **Quote** button in the note edit toolbar (`NoteEditToolbar.vue`), next to
YouTube, on markdown notes. It opens a sheet:

- **Quote** — textarea, pre-filled from the clipboard (same read as the
  YouTube button in `StackedNote.vue`). Always editable: Lens misreads the odd
  accent or ligature.
- **Chapter** — select listing the fiche's headings (see Placement), defaulting
  to the last one before the references. *(Builder's call, flagged for
  review: fiches are ordered per chapter and reading moves forward, so the last
  chapter is the right default.)*
- **Page** — optional, free text.
- **Thought** — textarea.
- **Scan with Lens** — opens Lens through an Android `intent://` link. When
  Remanso regains focus with the sheet open, it re-reads the clipboard and
  fills the quote if empty. Ships only if it actually opens Lens on the user's
  phone; otherwise dropped (untestable here, no device).

Save inserts the block and commits like a normal note save.

### What gets inserted

```markdown
> the passage, one `> ` per line
> — p. 112

the thought
```

The `— p. …` line is omitted when no page is given; the thought paragraph is
omitted when empty. Separated from surrounding content by blank lines.

### Placement

A pure function `insertQuote(content, block, chapter?)` in `src/utils/`, unit
tested, owns all of this:

1. Skip YAML frontmatter (`FRONTMATTER` in `src/utils/frontmatter.ts`).
2. **References block**: the last `---` line in the body (a thematic break)
   whose next non-blank line is a heading or line reading
   `Références` / `References` / `Référence` / `Reference`, accents optional
   (case-insensitive, optional `#`s, optional trailing `:`, optional bold).
   If found, everything from that `---` on is the references block.
   If not found, the end of the document plays that role.
3. **Chapters**: the headings (`#`…`######`) between frontmatter and the
   references block. The chosen chapter's section ends at the next heading of
   the same or higher level, or at the references block.
4. Insert at the end of the chosen section (trailing blank lines trimmed, so
   the quote follows the chapter's last content). With no heading in the body,
   insert just before the references block.

It is a convention, not a rule: a fiche without `---` + references or without
chapters still gets the quote at the end of its content.

### Share target

The PWA manifest (`vite.config.mts`, `VitePWA` `manifest`) declares a
`share_target` for text (`GET`, `title` / `text` / `url` params) pointing at a
route in the app. That route shows a fiche picker, then opens the chosen note
in edit mode with the Quote sheet pre-filled.

### Fiche picker

A search field over every markdown file of the repo (`store.files`, the tree
is already loaded, no content fetch). Empty query: recently opened notes
first. Typed query: fuzzy match on the file path, so `capi xxi` finds
`fiches/Le Capital au XXIe siècle.md`:

- case- and accent-insensitive (`etranger` matches `L'Étranger`),
- query words can match in any order, each as a subsequence,
- ranked by: match in the filename over match in the folder, contiguous over
  scattered, start-of-word over mid-word, then shorter paths.

*(Builder's call: a small in-house scorer in `src/utils/`, unit tested,
rather than a dependency like Fuse.js, because accent folding and word-order
freedom are the two things that matter here and both are a few lines.)*
Titles inside notes (first `#` heading) are not searched: that would mean
fetching every note.
Only useful when Lens (or another app) offers "Share" on selected text; the
Quote button + clipboard is the base path.

## Constraints

- Android Chrome asks for clipboard permission the first time; a failed read
  leaves the quote empty with no error (the user pastes by hand).
- Share target only works with the PWA installed.
- Push rights are needed to save, as for any edit.

## Left to the builder

- Sheet look and layout (DaisyUI modal, Tabler `quote` icon, `--link-accent`
  rules apply).
- How the share-target route remembers the last repo and lists recent notes.
- Test split: `insertQuote` in the jsdom suite; no browser spec needed.
