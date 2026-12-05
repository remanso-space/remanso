import { Ref, ref, watch } from "vue"

import { getFollows } from "@/modules/atproto/service/getFollows"

export const useFollows = (did: Ref<string | null>) => {
  const follows = ref<Set<string>>(new Set())
  /** The follows have answered: an empty set then means "follows no one". */
  const loaded = ref(false)
  const error = ref<Error | null>(null)

  const load = async (value: string | null) => {
    error.value = null
    loaded.value = false
    if (!value) {
      follows.value = new Set()
      return
    }
    try {
      follows.value = await getFollows(value)
      loaded.value = true
    } catch (e) {
      error.value = e instanceof Error ? e : new Error(String(e))
    }
  }

  watch(did, load, { immediate: true })

  const reload = () => load(did.value)

  return { follows, loaded, error, reload }
}
