<script lang="ts" setup>
import { computed, reactive, ref, watch } from "vue"
import { useRoute, useRouter } from "vue-router"

import NotePicker from "@/components/NotePicker.vue"
import QuoteForm from "@/components/QuoteForm.vue"
import { useGitHubContent } from "@/hooks/useGitHubContent.hook"
import { useLastVisitedRepos } from "@/modules/history/hooks/useLastVisitedRepos.hook"
import {
  latestQuoteTarget,
  type QuoteTargetNote,
  recentQuoteTargets,
  recordQuoteTarget
} from "@/modules/note/quote/quoteTargets"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"
import { insertQuote, type QuoteAdd } from "@/utils/insertQuote"
import { pathToNoteTitle } from "@/utils/noteTitle"
import { confirmMessage, errorMessage } from "@/utils/notif"

type Repo = { user: string; repo: string }

const route = useRoute()
const router = useRouter()
const store = useUserRepoStore()
const { lastVisitedRepos } = useLastVisitedRepos()

const queryParam = (name: string) => {
  const value = route.query[name]
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

const sharedText = computed(() => {
  const text = queryParam("text") || queryParam("title")
  const url = queryParam("url")
  return url && text.endsWith(url) ? text.slice(0, -url.length).trim() : text
})

const repoKey = (r: Repo) => `${r.user}/${r.repo}`

const target = ref<QuoteTargetNote | null>(latestQuoteTarget())
const choosing = ref(target.value === null)

const note = reactive({
  status: "idle" as "idle" | "loading" | "ready" | "missing" | "offline",
  content: "",
  sha: ""
})

const load = async () => {
  const t = target.value
  if (!t) return
  note.status = "loading"
  note.content = ""
  const result = await useGitHubContent(t).fetchFile(t.path)
  if (target.value !== t) return
  if (result.kind === "ok") {
    Object.assign(note, {
      status: "ready",
      content: result.content,
      sha: result.sha
    })
    return
  }
  note.status = result.kind
  if (result.kind === "missing") choosing.value = true
}

watch(target, load, { immediate: true })

const repoChoices = computed(() => {
  const repos: Repo[] = [...lastVisitedRepos.value]
  const t = target.value
  if (t && !repos.some((r) => repoKey(r) === repoKey(t))) repos.unshift(t)
  return repos
})

const pickerRepoKey = ref("")
const pickerRepo = computed(() =>
  repoChoices.value.find((r) => repoKey(r) === pickerRepoKey.value)
)

watch(
  repoChoices,
  (repos) => {
    if (!pickerRepo.value && repos.length)
      pickerRepoKey.value = repoKey(repos[0])
  },
  { immediate: true }
)

watch(
  [choosing, pickerRepo],
  ([isChoosing, r]) => {
    if (isChoosing && r) void store.setUserRepo(r.user, r.repo)
  },
  { immediate: true }
)

const filesReady = computed(
  () =>
    !!pickerRepo.value &&
    store.user === pickerRepo.value.user &&
    store.repo === pickerRepo.value.repo &&
    store.filesLoaded
)

const paths = computed(() =>
  filesReady.value ? store.files.flatMap((f) => (f.path ? [f.path] : [])) : []
)

const recent = computed(() =>
  pickerRepo.value
    ? recentQuoteTargets(pickerRepo.value.user, pickerRepo.value.repo)
    : []
)

const pick = (path: string) => {
  const r = pickerRepo.value
  if (!r) return
  target.value = { user: r.user, repo: r.repo, path }
  choosing.value = false
}

const saving = ref(false)
const formKey = ref(0)
const lastPassage = ref("")
const added = ref<{ title: string; target: QuoteTargetNote; sha: string }>()

const commit = async (
  t: QuoteTargetNote,
  block: string,
  chapterIndex: number | null
) => {
  const { updateFile, fetchFile } = useGitHubContent(t)
  const withQuote = () => insertQuote(note.content, block, chapterIndex)
  const put = () =>
    updateFile({
      content: withQuote(),
      path: t.path,
      sha: note.sha,
      silent: true
    })

  let result = await put()
  if (result.conflict) {
    const fresh = await fetchFile(t.path)
    if (fresh.kind !== "ok") return null
    Object.assign(note, { content: fresh.content, sha: fresh.sha })
    result = await put()
  }
  if (!result.sha) return null
  Object.assign(note, { content: withQuote(), sha: result.sha })
  return result.sha
}

const save = async ({ block, chapterIndex, passage }: QuoteAdd) => {
  const t = target.value
  if (!t || note.status !== "ready") return
  saving.value = true
  try {
    const sha = await commit(t, block, chapterIndex)
    if (!sha) {
      errorMessage("❌ The quote could not be saved")
      return
    }
    recordQuoteTarget(t)
    const title = pathToNoteTitle(t.path)
    confirmMessage(`✅ Quote added to ${title}`)
    added.value = { title, target: t, sha }
    lastPassage.value = passage
    formKey.value++
  } finally {
    saving.value = false
  }
}

const openNote = () => {
  if (!added.value) return
  const { target: t, sha } = added.value
  void router.push({
    name: "FluxNoteView",
    params: { user: t.user, repo: t.repo },
    query: { stackedNotes: sha }
  })
}
</script>

<template>
  <main class="quote-view">
    <h1 class="heading">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="icon icon-tabler icon-tabler-quote"
        width="26"
        height="26"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path
          d="M10 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"
        />
        <path
          d="M19 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"
        />
      </svg>
      Quote
    </h1>

    <div v-if="added" role="status" class="added">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="icon icon-tabler icon-tabler-circle-check"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
        <path d="M9 12l2 2l4 -4" />
      </svg>
      <span class="added-text">
        Added to <strong>{{ added.title }}</strong>
      </span>
      <button type="button" class="btn btn-sm btn-ghost" @click="openNote">
        Open note
      </button>
    </div>

    <p v-if="!repoChoices.length" class="hint">
      Open one of your repositories in Remanso first, then come back.
    </p>
    <quote-form
      v-else
      :key="formKey"
      :content="note.content"
      :initial-text="formKey === 0 ? sharedText : ''"
      :ignored-clipboard-text="lastPassage"
      :busy="saving || note.status !== 'ready' || choosing"
      @add="save"
    >
      <template #target>
        <div class="target">
          <template v-if="target && !choosing">
            <span class="label">Into</span>
            <div class="target-row">
              <div class="target-name">
                <strong>{{ pathToNoteTitle(target.path) }}</strong>
                <span class="repo">{{ repoKey(target) }}</span>
              </div>
              <button
                type="button"
                class="btn btn-sm btn-ghost"
                @click="choosing = true"
              >
                Change
              </button>
            </div>
            <p v-if="note.status === 'loading'" class="hint loading-row">
              <span class="loading loading-spinner loading-xs"></span>
              Loading the note…
            </p>
            <p v-else-if="note.status === 'offline'" role="alert" class="hint">
              This note could not be loaded.
              <button type="button" class="btn btn-xs btn-ghost" @click="load">
                Retry
              </button>
            </p>
          </template>

          <template v-else>
            <p
              v-if="target && note.status === 'missing'"
              role="alert"
              class="hint"
            >
              {{ pathToNoteTitle(target.path) }} is no longer in
              {{ repoKey(target) }}. Pick another note.
            </p>
            <label class="label" for="quote-view-repo">Repository</label>
            <select
              id="quote-view-repo"
              v-model="pickerRepoKey"
              class="select w-full"
            >
              <option
                v-for="r in repoChoices"
                :key="repoKey(r)"
                :value="repoKey(r)"
              >
                {{ repoKey(r) }}
              </option>
            </select>
            <note-picker
              v-if="filesReady"
              :paths="paths"
              :recent="recent"
              @pick="pick"
            />
            <p v-else-if="store.filesError" role="alert" class="hint">
              The notes of this repository could not be loaded.
            </p>
            <p v-else class="hint loading-row">
              <span class="loading loading-spinner loading-xs"></span>
              Loading notes…
            </p>
            <button
              v-if="target && note.status !== 'missing'"
              type="button"
              class="btn btn-sm btn-ghost self-start"
              @click="choosing = false"
            >
              Keep {{ pathToNoteTitle(target.path) }}
            </button>
          </template>
        </div>
      </template>
    </quote-form>
  </main>
</template>

<style scoped lang="scss">
.quote-view {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: min(100%, 40rem);
  margin: 0 auto;
  padding: 1.5rem 1rem 3rem;
}

.heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.5rem;
  line-height: 1.2;

  svg {
    color: var(--link-accent);
  }
}

/* Same rule as the passage, in the success colour: the quote has landed. */
.added {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.5rem 0.5rem 1rem;
  border-inline-start: 3px solid var(--color-success);
  border-radius: 0 var(--radius-field) var(--radius-field) 0;
  background-color: color-mix(in oklab, var(--color-success) 10%, transparent);

  svg {
    flex: none;
    color: var(--color-success);
  }
}

.added-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.target {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.target-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.target-name {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong {
    font-size: 1.125rem;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
}

.repo,
.hint {
  color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
}

.repo {
  font-size: 0.875rem;
}

.hint {
  margin: 0;
  font-size: 0.9375rem;
}

.loading-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.select {
  font-size: 1rem;
  min-height: 2.75rem;
}

@media (pointer: coarse) {
  .btn-sm {
    min-height: 2.75rem;
  }
}
</style>
