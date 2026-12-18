import { data } from "@/data/data"
import { DataType } from "@/data/DataType.enum"
import { AtprotoSession } from "@/data/models/AtprotoSession"

const SESSION_ID = `${DataType.AtprotoSession}-current`

export const loadSession = (): Promise<AtprotoSession | null> => {
  return data.get<DataType.AtprotoSession, AtprotoSession>(SESSION_ID)
}

// The worker's update reads then writes, so two saves in parallel share a _rev and one 409s.
let pendingSave: Promise<void> = Promise.resolve()

const writeSession = async (did: string, handle: string): Promise<void> => {
  const stored = await loadSession()
  if (stored?.did === did && stored.handle === handle) return

  const session: AtprotoSession = {
    _id: SESSION_ID,
    $type: DataType.AtprotoSession,
    did,
    handle
  }
  await data.update<DataType.AtprotoSession, AtprotoSession>(session)
}

export const saveSession = (did: string, handle: string): Promise<void> => {
  pendingSave = pendingSave
    .catch(() => undefined)
    .then(() => writeSession(did, handle))
  return pendingSave
}

export const clearSession = (): Promise<boolean> => {
  return data.remove(SESSION_ID)
}
