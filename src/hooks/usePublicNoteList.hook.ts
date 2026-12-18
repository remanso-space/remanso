import { computed, Ref, ref } from "vue"

import { useNoteAuthors } from "@/hooks/useNoteAuthors.hook"
import { PublicNoteListItem } from "@/modules/note/models/Note"

interface UsePublicNoteListOptions {
  did?: Ref<string | undefined>
}

export function usePublicNoteList(options?: UsePublicNoteListOptions) {
  const isLoading = ref(false)
  const notes = ref<PublicNoteListItem[]>([])
  const cursor = ref<string | null | undefined>(null)
  const error = ref<Error | null>(null)
  const hasLoaded = ref(false)
  const canLoadMore = computed(
    () => error.value === null && cursor.value !== undefined
  )

  const onLoadMore = async () => {
    if (isLoading.value) return
    isLoading.value = true
    error.value = null

    const path = options?.did?.value ? `/${options.did.value}/notes` : "/notes"
    const noteAPI = new URL(path, "https://api.remanso.space")
    // An author's page groups notes under the months they were published, so
    // it must list them in that order: the default (rkey) is creation order,
    // and a note dated earlier or later than it was written would split a month.
    if (options?.did?.value) {
      noteAPI.searchParams.set("sort", "publishedAt")
      noteAPI.searchParams.set("order", "desc")
    }

    if (cursor.value) {
      noteAPI.searchParams.set("cursor", cursor.value)
    }

    try {
      const response = await fetch(noteAPI)
      if (!response.ok) {
        throw new Error(`Public notes request failed (${response.status})`)
      }
      const data: { notes: PublicNoteListItem[]; cursor: string | undefined } =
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

  const { authors, getAuthor } = useNoteAuthors(notes)

  return {
    notes,
    isLoading,
    canLoadMore,
    onLoadMore,
    error,
    hasLoaded,
    retry,
    authors,
    getAuthor
  }
}
