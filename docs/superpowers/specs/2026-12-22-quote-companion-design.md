# Igarapé: read a passage off a page, on the phone

Follow-up to `2026-12-19-reading-quotes-design.md` (its approach C).

## Intent

The reading-quotes flow uses Google Lens only to turn a book page into text.
Lens surrounds that with translate, search, speak and create, which is noise
for this job, and it can leave photos behind on the phone. The companion is a
small Android App that does one thing: photograph a page (or open an image),
let the reader select the passage on the photo, and hand the text to
Remanso's `/quote` page, which already picks the note and commits.

## Goals

- Select the passage directly on the photo, word to word, like selecting text.
- One photo can hold two facing pages; selecting runs down the left page before
  the right one.
- A quote can be built from several pieces: several selections on one photo,
  and selections across photos when the page has to be turned.
- Recognition is on the device and works offline: French, English, Portuguese
  (Latin script) and Korean.
- The selected text is editable before it leaves the App (a misread accent,
  a ligature, a `[…]` between pieces).
- One tap sends it to Remanso.

## Non-goals

- Picking the note, the chapter or the page, and committing: Remanso's `/quote`
  does that already.
- GitHub login or any network access in the companion.
- Dictation. Later, only if Android's on-device recognizer
  (`SpeechRecognizer.createOnDeviceSpeechRecognizer`, Android 12+) handles
  French well enough; not in this version.
- Translate, search, read aloud, history of past captures.

## Anti-goals

- A photo that ends up anywhere: gallery, app storage, cache, a temp file.
  Photos live in memory only, until the next photo, a send, or leaving the
  capture.
- The App talking to a server, including the recognizer's own usage logging.
- A selection that runs across both pages line by line on a two-page photo.

## Name and voice

**Igarapé** (`applicationId dev.apoena.igarape`, Gitea repo `igarape`): in the
Amazon, the small stream that feeds the river; Tupi for "canoe path". It joins
Remanso, Pororoca and Apoena, all Brazilian Portuguese or Tupi words of water
and the river: Igarapé is the stream carrying passages from books into the
Remanso.

Copy inside the App follows Remanso's voice: short, plain, quiet labels
("From what you read", "Quote"), nothing that sounds like a tool or a scanner.

## Constraints

- Store App: built with the `apoena-android-app` skill (Kotlin + Compose,
  `applicationId dev.apoena.<name>`, `minSdk 26`, signed release through
  Gitea Actions, listed in the Store). Its own Gitea repo, not inside Remanso.
- Remanso's `/quote` reads the text from `?text=` (`src/views/QuoteView.vue`,
  `sharedText`); `title` and `url` are also read, nothing else. No Remanso
  change is needed for this version.
- No device in the dev container: the camera and the hand-off to Remanso can
  only be checked on the user's phone.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Native Android App, ML Kit Text Recognition v2 with bundled Latin and Korean models | Recognition closest to Lens on photographed pages, offline, gives each word's position on the photo. ML Kit is Google's closed-source code, though it runs entirely on the device without Play services. |
| B | Native Android App, Tesseract or PaddleOCR | Fully open source. Tesseract reads curved pages and French typography clearly worse (why Lens was kept in the first place); PaddleOCR is a heavy integration with weaker Korean. |
| C | Inside the Remanso PWA, Tesseract.js or PaddleOCR in WASM | Nothing to install, one app. Same quality problem, slow and battery-heavy on a phone, and a camera tool inside a reading app. |

A was picked for recognition quality, offline use, and because the Store
pipeline already ships native Apps.

## The design

### Screens

One screen with two states.

**Camera.** Opens straight to a CameraX preview with a shutter button and an
"image" button. The shutter uses `ImageCapture.takePicture` with the in-memory
callback (`OnImageCapturedCallback`), never the file variant. The image button
uses Android's photo picker (`PickVisualMedia`, images only) and decodes the
picked image into memory without copying it. If pieces already exist, they stay
visible at the bottom.

**Photo.** The frozen photo, recognized, fills the top. Below it, the quote
field (editable) and two actions: **+ Photo** (back to the camera, the photo is
dropped, the pieces stay) and **→ Remanso**. Back from the photo returns to the
camera and drops the photo; back from the camera with pieces asks before
discarding them.

```
┌─────────────────────────┐
│ [photo: two pages]      │
│  left ▓▓▓▓▓ │ ▓▓▓▓ right│
├─────────────────────────┤
│ « piece 1 piece 2 »  ✎  │
│ [+ Photo]   [→ Remanso] │
└─────────────────────────┘
```

### Selecting on the photo

- Recognition returns words (ML Kit elements) with their boxes. Words are
  put in reading order: columns left to right (a two-page photo splits at the
  gutter into two columns), lines top to bottom within a column, words left to
  right within a line.
- One finger pressed on a word starts a piece; dragging extends it to the word
  under the finger, along reading order; releasing appends the piece to the
  quote. Selected words are highlighted on the photo.
- Two fingers pinch and pan the photo: a two-page photo makes words small, and
  selecting needs zoom.
- A piece's text joins its words with spaces and its lines with a space; a
  hyphen at the end of a line is removed and the two halves joined
  (`contem-` + `porain` → `contemporain`). *Builder's call: compound words split
  at their own hyphen (`peut-` / `être`) come out wrong; the edit field fixes
  the rare case.*
- Pieces are joined with a single space. The App cannot tell a page turn from a
  deliberate cut, so `[…]` is added by hand.
- Once the reader has edited the quote field, a new piece is appended to the end
  of the edited text.

### Languages

The Latin recognizer runs by default (French, English, Portuguese). A **한**
toggle on the camera screen switches to the Korean recognizer instead, which
also reads Latin script, so a mixed page still comes out whole and no word is
recognized twice. The toggle is remembered between uses (a preference, not a
photo or a quote). *(My call: running both on every photo doubles the wait for
a rare case and duplicates words.)*

### Handing off to Remanso

**→ Remanso** opens `https://remanso.space/quote?text=<url-encoded quote>` with
an `ACTION_VIEW` intent. The installed Remanso PWA claims its own URLs on
Android, so it opens there (in the browser otherwise). The App then clears the
quote and returns to the camera.

### Privacy

- Permissions: `CAMERA` only. The `INTERNET` permission is removed from the
  merged manifest (`tools:node="remove"`), so neither the App nor ML Kit can send
  anything. Opening the Remanso URL goes through another app and needs no
  permission.
- No photo or quote is written to disk. Pieces survive rotation (ViewModel) but
  not process death: losing a half-built quote is acceptable, keeping it would
  mean writing it.

## First check on the phone

Bundled ML Kit recognizes with `INTERNET` removed: take a photo in airplane
mode on the first build. If it doesn't, this design comes back for a decision.

## Left to the builder

- License: MIT, like every other Store App. *(My call.)*

- The icon (a Tabler outline icon, asked by the skill).
- How the gutter is found on a two-page photo, as long as a selection never
  crosses into the other page mid-column.
- Highlight style, layout details, empty and error states (nothing recognized,
  camera permission denied).
- Unit tests for the pure parts: reading order, piece text (hyphen joining),
  joining pieces, building the URL.

## Later

- Page number: tap it on the photo and send `&page=` once `/quote` reads it.
- Dictation, on-device only (see Non-goals).
