import { computedAsync } from "@vueuse/core"
import { computed, ComputedRef, ref } from "vue"

import { markdownBuilder } from "@/hooks/useMarkdown.hook"
import { useNoteRecording } from "@/hooks/useNoteRecording.hook"
import { getAuthor } from "@/modules/atproto/getAuthor"
import { getUrl } from "@/modules/atproto/getUrl"
import type { PublicNoteRecord } from "@/modules/atproto/publicNote.types"
import { withATProtoImages } from "@/modules/atproto/withATProtoImages"
import { stripLeadingTitle } from "@/utils/stripLeadingTitle"

interface UsePublicNoteRecordOptions {
  /**
   * Drop the note's own `# Title` heading from the body, for views that print
   * the title themselves. Stacked notes keep it: they show the record as it was
   * written.
   */
  stripTitle?: boolean
}

/**
 * Fetch one public note out of its author's repo and turn it into rendered
 * HTML, images resolved against that repo's PDS.
 */
export const usePublicNoteRecord = (
  did: ComputedRef<string>,
  rkey: ComputedRef<string>,
  options: UsePublicNoteRecordOptions = {}
) => {
  // Bumped by retry so the author, the url and the record are asked again.
  const attempt = ref(0)
  const author = computedAsync(async () => {
    void attempt.value
    return getAuthor(did.value)
  })
  /** undefined while resolving; null when the author's PDS could not be found. */
  const url = computedAsync<string | null | undefined>(async () => {
    void attempt.value
    return getUrl({ did: did.value, rkey: rkey.value })
  }, undefined)

  const noteNotFound = ref(false)
  /** The record could not be reached (offline, PDS down): unlike noteNotFound,
   * this says nothing about whether the note still exists. */
  const loadFailed = ref(false)
  const noteRecord = computedAsync(
    async () => {
      // The url comes back identical on retry, so read the attempt directly.
      void attempt.value
      const recordUrl = url.value
      noteNotFound.value = false
      loadFailed.value = false
      if (recordUrl === undefined) return null
      if (recordUrl === null) {
        loadFailed.value = true
        return null
      }
      const response = await fetch(recordUrl)
      // The PDS answers a missing record with 400 RecordNotFound.
      if (response.status === 404 || response.status === 400) {
        noteNotFound.value = true
        return null
      }
      if (!response.ok) {
        throw new Error(`Note request failed (${response.status})`)
      }
      return response.json() as Promise<PublicNoteRecord>
    },
    undefined,
    {
      onError: () => {
        loadFailed.value = true
      }
    }
  )

  const retry = () => {
    loadFailed.value = false
    attempt.value++
  }

  const { toHTML } = markdownBuilder()
  const title = computed(() => noteRecord.value?.value.title)
  const content = computed(() => {
    const record = noteRecord.value?.value
    if (!record?.content || !author.value) return ""

    const markdown = options.stripTitle
      ? stripLeadingTitle(record.content, title.value)
      : record.content

    return toHTML(
      withATProtoImages(markdown, { pds: author.value.pds, did: did.value })
    )
  })

  const { atUri: recordingAtUri, recording } = useNoteRecording(did, rkey)

  /**
   * The recording takes its slot only once the note is here and only if the
   * note does not already place it itself: a note written under the old model
   * carries the at-uri inline in its markdown, where markdown-it-recording
   * mounts a player of its own. Waiting for the content also avoids showing the
   * slot above the skeleton and then moving it when the inline copy turns up.
   */
  const showRecording = computed(
    () =>
      !!recording.value &&
      !!content.value &&
      !noteRecord.value?.value.content.includes(recordingAtUri.value)
  )

  return {
    author,
    url,
    noteRecord,
    noteNotFound,
    loadFailed,
    retry,
    title,
    content,
    recording,
    recordingAtUri,
    showRecording
  }
}
