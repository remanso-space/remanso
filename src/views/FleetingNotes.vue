<script lang="ts" setup>
import { format } from "date-fns"
import { computed, watch } from "vue"

import FluxNote from "@/components/FluxNote.vue"
import SheetTitle from "@/components/SheetTitle.vue"
import { useEditionMode } from "@/hooks/useEditionMode"
import { useGitHubContent } from "@/hooks/useGitHubContent.hook"
import { useRouteQueryStackedNotes } from "@/hooks/useRouteQueryStackedNotes.hook"
import { prepareNoteCache } from "@/modules/note/cache/prepareNoteCache"
import EditNote from "@/modules/note/components/EditNote.vue"
import { useFleetingDraft } from "@/modules/note/hooks/useFleetingDraft"
import { useFolderNotes } from "@/modules/note/hooks/useFolderNotes"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"
import { encodeUTF8ToBase64 } from "@/utils/decodeBase64ToUTF8"
import { confirmMessage, errorMessage } from "@/utils/notif"
import { extractYouTubeId, fetchYouTubeMeta } from "@/utils/youtube"

const FLEETING_NOTES_FOLDER = ["inbox", "_inbox"]

const props = defineProps<{ user: string; repo: string }>()
const user = computed(() => props.user)
const repo = computed(() => props.repo)

const { addStackedNote } = useRouteQueryStackedNotes()
const { content } = useFolderNotes(FLEETING_NOTES_FOLDER)

const today = format(new Date(), "yyyy-MM-dd")
const newContentPath = `_inbox/${today}.md`
const {
  draft: newContent,
  hasDraft,
  clearDraft
} = useFleetingDraft(props.user, props.repo)
const { mode, toggleMode } = useEditionMode()
if (hasDraft) {
  mode.value = "edit"
}

const handleYouTube = async () => {
  if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
    errorMessage("Clipboard access is not available.")
    return
  }

  let clipboardText: string

  try {
    clipboardText = (await navigator.clipboard.readText()).trim()
  } catch (err) {
    console.warn(err)

    errorMessage("Unable to read from the clipboard.")
    return
  }

  if (!clipboardText) {
    errorMessage("Clipboard is empty.")
    return
  }

  const videoId = extractYouTubeId(clipboardText)

  if (!videoId) {
    errorMessage("The clipboard does not contain a valid YouTube link or id.")
    return
  }

  const meta = await fetchYouTubeMeta(videoId)
  const caption = meta
    ? [meta.title, meta.author].filter(Boolean).join(" · ")
    : ""
  const snippet = caption
    ? `@[youtube](${videoId})\n\n- ${caption}`
    : `@[youtube](${videoId})`
  try {
    await navigator.clipboard.writeText(snippet)
  } catch {
    errorMessage("Unable to paste to the clipboard.")
  }

  confirmMessage("YouTube video embed added to the note.")
}

const { createFile } = useGitHubContent({
  repo: repo.value,
  user: user.value
})

const hasTodayNote = computed(() => content.value.includes(today))

const store = useUserRepoStore()
const canPush = computed(() => store.canPush)

watch(mode, async (newMode) => {
  if (newMode === "read" && newContent.value.trim() !== "") {
    const content = `# ${new Date().toLocaleDateString()}\n\n${
      newContent.value
    }`

    const { sha: newSha } = await createFile({
      content,
      path: newContentPath
    })

    if (!newSha) {
      return
    }

    clearDraft()
    const { saveCacheNote } = prepareNoteCache(newSha, newContentPath)
    await saveCacheNote(encodeUTF8ToBase64(content), {
      editedSha: newSha,
      path: newContentPath
    })

    addStackedNote("", newSha)
  }
})
</script>

<template>
  <div class="fleeting-notes">
    <flux-note
      key="fleeting-notes"
      :user="user"
      :repo="repo"
      :content="content"
    >
      <sheet-title :eyebrow="`${user}/${repo}`" title="Inbox" />
      <div class="actions">
        <button
          v-if="(!hasTodayNote || newContent.trim()) && canPush"
          class="btn btn-secondary"
          @click="toggleMode"
        >
          new fleeting note
        </button>
        <button v-if="canPush" class="btn btn-outline" @click="handleYouTube">
          YouTube
        </button>
      </div>

      <div v-if="mode === 'edit'">
        <edit-note v-model="newContent" />
        <div class="columns">
          <div class="column is-half">
            <button class="btn btn-outline" @click="toggleMode">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="icon icon-tabler icon-tabler-device-floppy"
                width="28"
                height="28"
                viewBox="0 0 24 24"
                stroke-width="1.5"
                stroke="currentColor"
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path
                  d="M6 4h10l4 4v10a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2"
                />
                <circle cx="12" cy="14" r="2" />
                <polyline points="14 4 14 8 8 8 8 4" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <template #empty><p>Your inbox is empty.</p></template>
    </flux-note>
  </div>
</template>

<style scoped lang="scss">
.fleeting-notes {
  display: flex;
  flex: 1;

  .column {
    display: flex;
    justify-content: center;
  }

  .actions {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 1rem;
  }
}
</style>
