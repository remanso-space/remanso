import { onScopeDispose, ref } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"

import { data } from "@/data/data"
import { DataType } from "@/data/DataType.enum"
import { useGitHubContent } from "@/hooks/useGitHubContent.hook"
import {
  CARDS_SPACE_TYPE,
  listCardReviews,
  putCardReview
} from "@/modules/atproto/cardReviewSpace"
import {
  hasSpaceScope,
  type SpaceSession
} from "@/modules/atproto/service/space"
import { RepetitionCard } from "@/modules/card/models/RepetitionCard"
import {
  cardFromEntry,
  cardPathFromId,
  entryFromCard,
  mergeRepetitions,
  parseRepetitionFile,
  REPETITION_FILE_PATH,
  RepetitionEntries,
  repoCardPrefix,
  sameEntry,
  unscopedCardId
} from "@/modules/card/services/repetitionSync"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"

const PUSH_DELAY_MS = 2_000
const NEVER_ANSWERED = new Date(0).toISOString()

const MIGRATED_TYPE = "RepetitionSyncMigrated"

/**
 * Keeps the local review state and the reader's private `space.remanso.cards`
 * space in step, so a session continues on every device signed in to the same
 * ATProto account. Without that session the state stays on this device.
 */
export const useRepetitionSync = () => {
  const store = useUserRepoStore()
  const { did, getSession } = useAtprotoLogin()

  const needsCardsSignIn = ref(false)
  let cardPaths: string[] = []
  let pushTimer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<boolean> = Promise.resolve(true)

  const currentSession = async (): Promise<SpaceSession | null> => {
    if (!did.value) {
      needsCardsSignIn.value = false
      return null
    }
    const session = await getSession().catch(() => null)
    if (!session) return null
    const scope = await session
      .getTokenInfo(false)
      .then((info) => info.scope)
      .catch(() => null)
    needsCardsSignIn.value =
      scope !== null && !hasSpaceScope(scope, CARDS_SPACE_TYPE)
    if (scope === null || needsCardsSignIn.value) return null
    return {
      did: session.did,
      fetchHandler: session.fetchHandler.bind(session)
    }
  }

  const readLocal = async () => {
    const docs = await data.getAll<DataType.RepetitionCard, RepetitionCard>({
      prefix: repoCardPrefix(store.user, store.repo)
    })

    const byPath = new Map<string, RepetitionCard>()
    const entries: RepetitionEntries = {}

    for (const doc of docs) {
      const path = cardPathFromId(store.user, store.repo, doc._id ?? "")
      if (!path) continue
      byPath.set(path, doc)
      entries[path] = entryFromCard(doc)
    }

    return { byPath, entries }
  }

  const writeLocal = async (
    local: Awaited<ReturnType<typeof readLocal>>,
    merged: RepetitionEntries
  ) => {
    const updates = Object.entries(merged)
      .filter(([path, entry]) => !sameEntry(local.entries[path], entry))
      .map(([path, entry]) => ({
        ...(local.byPath.get(path) ?? {}),
        ...cardFromEntry(store.user, store.repo, path, entry)
      }))

    if (updates.length) {
      await data.bulkUpdate<DataType.RepetitionCard, RepetitionCard>(updates)
    }
  }

  const migratedId = () =>
    `${MIGRATED_TYPE}-${store.user.toLowerCase()}/${store.repo.toLowerCase()}`

  /**
   * Once per repo: take in `.remanso.cards.json`, where progress lived before,
   * and the local docs saved before ids carried the repo. Those docs name no
   * repo, so the first repo holding a Card at their Path claims them.
   */
  const migrate = async () => {
    if (!cardPaths.length) return
    if (await data.get(migratedId())) return

    const file = await useGitHubContent({
      user: store.user,
      repo: store.repo
    }).fetchFile(REPETITION_FILE_PATH)
    if (file.kind === "offline") return

    const fromFile = file.kind === "ok" ? parseRepetitionFile(file.content) : {}

    const unscoped: RepetitionEntries = {}
    const unscopedIds: string[] = []
    for (const path of cardPaths) {
      const doc = await data.get<DataType.RepetitionCard, RepetitionCard>(
        unscopedCardId(path)
      )
      if (!doc?._id) continue
      unscoped[path] = entryFromCard(doc)
      unscopedIds.push(doc._id)
    }

    const local = await readLocal()
    await writeLocal(
      local,
      mergeRepetitions(mergeRepetitions(local.entries, unscoped), fromFile)
    )
    for (const id of unscopedIds) {
      await data.remove(id)
    }
    await data.add({
      _id: migratedId(),
      $type: MIGRATED_TYPE as DataType
    })
  }

  const syncOnce = async (): Promise<boolean> => {
    if (!store.user || !store.repo) return false

    await migrate()

    const session = await currentSession()
    if (!session) return false

    const { user: owner, repo } = store
    let remote: RepetitionEntries
    try {
      remote = Object.fromEntries(
        (await listCardReviews(session, owner, repo)).map(
          ({ path, level, repeatDate, needsReview, updatedAt }) => [
            path,
            { level, repeatDate, needsReview, updatedAt }
          ]
        )
      )
    } catch (e) {
      console.warn("[cards] space unreachable, keeping local", e)
      return false
    }

    const local = await readLocal()
    const merged = mergeRepetitions(local.entries, remote)
    await writeLocal(local, merged)

    const stale = Object.entries(merged).filter(
      ([path, entry]) =>
        entry.updatedAt > NEVER_ANSWERED && !sameEntry(remote[path], entry)
    )
    try {
      for (const [path, entry] of stale) {
        await putCardReview(session, { owner, repo, path, ...entry })
      }
    } catch (e) {
      console.warn("[cards] space write failed, keeping local", e)
      return false
    }

    return true
  }

  /**
   * Migrate, pull, merge, write back whatever each side was missing. Returns
   * false when the space is out of reach, so callers keep working locally.
   * Pass the repo's Card paths when they change; later calls reuse them.
   */
  const sync = (paths?: string[]): Promise<boolean> => {
    if (paths) cardPaths = paths
    running = running.catch(() => false).then(syncOnce)
    return running
  }

  /** Called after each answer; batches a burst of answers into one sync. */
  const pushSoon = () => {
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => {
      pushTimer = undefined
      sync()
    }, PUSH_DELAY_MS)
  }

  const pushNow = async () => {
    clearTimeout(pushTimer)
    pushTimer = undefined
    await sync()
  }

  // Leaving the view mid-batch should still send the answers already given.
  onScopeDispose(() => {
    if (pushTimer) pushNow()
  })

  return { sync, pushSoon, pushNow, needsCardsSignIn }
}
