# Card reviews on the PDS

## Why

Review progress for spaced repetition Cards (level, next date, needs-review) is
committed to `.remanso.cards.json` at the repo root. In a public repo that makes
a reader's review history public, it only syncs for readers with push rights,
and every answer burst is a commit. It is also not scoped by repo: card ids are
`RepetitionCard-<path>` in one shared PouchDB, so two repos' Cards leak into each
other's file and share state when their paths match.

Move review progress to the reader's own PDS, in a private ATProto space, the
way favorites already are (`src/modules/atproto/favoriteSpace.ts`).

## Goals

- Review progress is private to the reader and syncs across their devices
  whenever they are signed in with ATProto, whatever their rights on the repo.
- Progress is scoped per repo: same path in two repos, two separate Cards.
- Existing progress in `.remanso.cards.json` is not lost.

## Non-goals

- Keeping `.remanso.cards.json` in sync (approach A: it is replaced).
- Deleting `.remanso.cards.json` from repos: left to the reader.
- Surviving a repo rename or transfer (progress is keyed by `owner/repo`).
- Changing the scheduling rules, the Card format, or the review UI.

## Approaches

- **A. Replace the repo file with the PDS (picked).** One sync path, nothing
  public. Without an ATProto login, progress stays on the device.
- **B. Keep both**, PDS when signed in, repo file otherwise. Works without
  ATProto, but keeps two sync paths and the public file.

The reader picked A.

## Design

**Space and record** (lexicons in `remanso-jetstream/lexicons/space/remanso/`,
next to `favorites.json`):

- Space `space.remanso.cards`, skey `self`, personal space policy. A separate
  space from favorites, so each keeps its own scope (my call).
- Collection `space.remanso.cardReview`, one record per Card:
  `{ owner, repo, path, level, repeatDate, needsReview, updatedAt }`.
- rkey: hex SHA-256 of `owner/repo/path`, lowercased owner and repo. Paths hold
  `/` and accents, which record keys forbid; the record carries the readable
  fields (my call).

**Scope**: add
`space:space.remanso.cards?collection=space.remanso.cardReview&manage=create`
to `public/client-metadata.json` and the `scope` in `src/main.ts`. A session
granted before it lacks the scope: like favorites, sync is skipped and the
reader is offered to sign in again.

**Sync** (`useRepetitionSync`): same contract as today, `sync()` before
loading Cards and `pushSoon()` after each answer, but against the space:
list the current repo's records, merge per Card on `updatedAt` (last answer
wins, `mergeRepetitions` unchanged), write newer local entries with
`putRecord`, create the space on `SpaceNotFound`. No ATProto session or no
scope: local only, no error.

**Local ids**: `RepetitionCard-<owner>/<repo>/<path>`. "Cards to review" lists
only the current repo's Cards.

**Migration**, on a repo's first sync:

1. If `.remanso.cards.json` exists, merge its entries in as remote entries.
2. Old unscoped local docs whose path matches a Card file in this repo are
   adopted under the scoped id, then deleted (my call: the first repo opened
   claims them, which matches the single-repo case that worked before).
3. Push the result to the space. The repo file is never written again.

## Left to the builder

- Listing: filter the space by repo client-side (one `listRecords` walk,
  cached for the session) or by rkey; either is fine at a few hundred Cards.
- Where the "sign in again" prompt shows on the Cards page.
- Tests mirror `favoriteSpace.spec.ts` and `repetitionSync.spec.ts`.
