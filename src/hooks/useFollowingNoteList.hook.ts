import { computed, Ref, ref, watch } from "vue"

import { useNoteAuthors } from "@/hooks/useNoteAuthors.hook"
import { PublicNoteListItem } from "@/modules/note/models/Note"

export function useFollowingNoteList(
  dids: Ref<Set<string>>,
  enabled: Ref<boolean>
) {
  const isLoading = ref(false)
  const notes = ref<PublicNoteListItem[]>([])
  const cursor = ref<string | null | undefined>(null)
  const error = ref<Error | null>(null)
  const hasLoaded = ref(false)
  const canLoadMore = computed(
    () =>
      error.value === null && dids.value.size > 0 && cursor.value !== undefined
  )

  const onLoadMore = async () => {
    if (isLoading.value) return
    if (dids.value.size === 0) return

    isLoading.value = true
    error.value = null

    // Publication order, as on /pub's All tab (see usePublicNoteList).
    const body: {
      dids: string[]
      limit: number
      sort: "publishedAt"
      order: "desc"
      cursor?: string
    } = {
      dids: [...dids.value],
      limit: 20,
      sort: "publishedAt",
      order: "desc"
    }

    if (cursor.value) {
      body.cursor = cursor.value
    }

    try {
      const response = await fetch("https://api.remanso.space/notes/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      })
      if (!response.ok) {
        throw new Error(`Following feed request failed (${response.status})`)
      }

      const data: { notes: PublicNoteListItem[]; cursor?: string } =
        await response.json()

      notes.value.push(...data.notes)
      cursor.value = data.cursor
      hasLoaded.value = true
    } catch (e) {
      error.value = e instanceof Error ? e : new Error(String(e))
    } finally {
      isLoading.value = false
    }
  }

  const retry = () => {
    error.value = null
    return onLoadMore()
  }

  watch(dids, (newDids) => {
    if (!enabled.value) return
    if (newDids.size > 0 && notes.value.length === 0) {
      onLoadMore()
    }
  })

  watch(enabled, (isEnabled) => {
    if (isEnabled && dids.value.size > 0 && notes.value.length === 0) {
      onLoadMore()
    }
  })

  const { getAuthor } = useNoteAuthors(notes)

  return {
    notes,
    isLoading,
    canLoadMore,
    onLoadMore,
    error,
    hasLoaded,
    retry,
    getAuthor
  }
}
