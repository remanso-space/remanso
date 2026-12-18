import { computed, onMounted, ref, watch } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"

import { data, generateId } from "@/data/data"
import { DataType } from "@/data/DataType.enum"
import {
  listRemoteFavorites,
  mergeFavorites,
  putRemoteFavorite,
  type RemoteFavorite,
  type SpaceSession
} from "@/modules/atproto/favoriteSpace"
import { RepoBase } from "@/modules/repo/interfaces/RepoBase"
import { FavoriteRepo } from "@/modules/repo/models/FavoriteRepo"

const ID_PREFIX = `${DataType.FavoriteRepo}-`
const RECORD_KEY = /^[A-Za-z0-9._:~-]{1,512}$/

const savedRepos = ref<FavoriteRepo[]>([])

const getFavorites = async () => {
  savedRepos.value = await data.getAll<DataType.FavoriteRepo, FavoriteRepo>({
    prefix: DataType.FavoriteRepo
  })
}

const toRemote = (favorite: FavoriteRepo): RemoteFavorite | null => {
  const repoId = favorite._id?.startsWith(ID_PREFIX)
    ? favorite._id.slice(ID_PREFIX.length)
    : undefined
  if (!repoId || !RECORD_KEY.test(repoId)) return null
  return {
    repoId,
    name: favorite.name,
    isPrivate: favorite.isPrivate,
    isFavorite: favorite.isFavorite,
    updatedAt: favorite.updatedAt ?? ""
  }
}

const toLocal = (favorite: RemoteFavorite): FavoriteRepo => ({
  _id: generateId(DataType.FavoriteRepo, favorite.repoId),
  $type: DataType.FavoriteRepo,
  name: favorite.name,
  isPrivate: favorite.isPrivate,
  isFavorite: favorite.isFavorite,
  updatedAt: favorite.updatedAt
})

let syncing: Promise<void> | null = null

/** Two-way merge with the user's private ATProto space. Without the space scope it fails and favorites stay local. */
const syncWithSpace = (
  session: SpaceSession & { grantedScope: () => Promise<string> }
): Promise<void> => {
  syncing ??= (async () => {
    try {
      await getFavorites()
      const local = savedRepos.value
        .map(toRemote)
        .filter((f): f is RemoteFavorite => f !== null)
      const { toLocal: pulled, toRemote: pushed } = mergeFavorites(
        local,
        await listRemoteFavorites(session)
      )

      const now = new Date().toISOString()
      for (const favorite of pushed) {
        const dated = { ...favorite, updatedAt: favorite.updatedAt || now }
        await putRemoteFavorite(session, dated)
        if (!favorite.updatedAt) pulled.push(dated)
      }
      if (pulled.length) {
        await data.bulkUpdate(pulled.map(toLocal))
        await getFavorites()
      }
    } catch (e) {
      const granted = await session.grantedScope().catch(() => "unknown")
      console.warn(
        `[favorites] space sync failed, keeping local. Granted scope: ${granted}`,
        e
      )
    } finally {
      syncing = null
    }
  })()
  return syncing
}

export const useFavoriteRepos = () => {
  const { did, getSession } = useAtprotoLogin()

  const currentSession = async () => {
    if (!did.value) return null
    const session = await getSession().catch(() => null)
    return session
      ? {
          did: session.did,
          fetchHandler: session.fetchHandler.bind(session),
          grantedScope: async () => (await session.getTokenInfo(false)).scope
        }
      : null
  }

  const savedFavoriteRepos = computed(() => {
    const seen = new Map<string, FavoriteRepo>()
    for (const repo of savedRepos.value) {
      if (repo.isFavorite && !seen.has(repo.name)) {
        seen.set(repo.name, repo)
      }
    }
    return [...seen.values()]
  })

  onMounted(() => {
    getFavorites()
  })

  watch(
    did,
    async (value) => {
      if (!value) return
      const session = await currentSession()
      if (session) await syncWithSpace(session)
    },
    { immediate: true }
  )

  const toggleFavorite = async (repo: RepoBase, isFavorite: boolean) => {
    const favorite: FavoriteRepo = {
      _id: generateId(DataType.FavoriteRepo, repo.id),
      $type: DataType.FavoriteRepo,
      isFavorite,
      name: repo.name,
      isPrivate: repo.isPrivate,
      updatedAt: new Date().toISOString()
    }

    await data.update(favorite)
    await getFavorites()

    const remote = toRemote(favorite)
    const session = remote && (await currentSession())
    if (remote && session) {
      await putRemoteFavorite(session, remote).catch((e) =>
        console.warn("[favorites] couldn't save to space", e)
      )
    }
  }

  return {
    savedRepos,
    savedFavoriteRepos,
    addFavorite: (repo: RepoBase) => toggleFavorite(repo, true),
    removeFavorite: (repo: RepoBase) => toggleFavorite(repo, false)
  }
}
