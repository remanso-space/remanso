<script lang="ts" setup>
import { computed, ref, watch } from "vue"
import { useRoute, useRouter } from "vue-router"

import NotePicker from "@/components/NotePicker.vue"
import { useLastVisitedRepos } from "@/modules/history/hooks/useLastVisitedRepos.hook"
import { useQuoteDraftStore } from "@/modules/note/quote/quoteDraft.store"
import { recentQuoteTargets } from "@/modules/note/quote/quoteTargets"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"
import { errorMessage } from "@/utils/notif"

const route = useRoute()
const router = useRouter()
const store = useUserRepoStore()
const draftStore = useQuoteDraftStore()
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

const repoKey = (r: { user: string; repo: string }) => `${r.user}/${r.repo}`
const selectedKey = ref("")
const selected = computed(() =>
  lastVisitedRepos.value.find((r) => repoKey(r) === selectedKey.value)
)

watch(
  lastVisitedRepos,
  (repos) => {
    if (!selected.value && repos.length) selectedKey.value = repoKey(repos[0])
  },
  { immediate: true }
)

watch(
  selected,
  (r) => {
    if (r) void store.setUserRepo(r.user, r.repo)
  },
  { immediate: true }
)

const filesReady = computed(
  () =>
    !!selected.value &&
    store.user === selected.value.user &&
    store.repo === selected.value.repo &&
    store.filesLoaded
)

const paths = computed(() =>
  filesReady.value ? store.files.flatMap((f) => (f.path ? [f.path] : [])) : []
)

const recent = computed(() =>
  selected.value
    ? recentQuoteTargets(selected.value.user, selected.value.repo)
    : []
)

const pick = (path: string) => {
  const target = selected.value
  const sha = store.files.find((f) => f.path === path)?.sha
  if (!target || !sha) {
    errorMessage("This note could not be found in the repository.")
    return
  }
  draftStore.set({
    user: target.user,
    repo: target.repo,
    path,
    text: sharedText.value
  })
  void router.push({
    name: "FluxNoteView",
    params: { user: target.user, repo: target.repo },
    query: { stackedNotes: sha }
  })
}
</script>

<template>
  <main class="share-quote">
    <h1 class="heading">Quote into a note</h1>

    <blockquote v-if="sharedText" class="passage">{{ sharedText }}</blockquote>
    <p v-else class="hint">
      Nothing came with the share: the Quote sheet will open empty.
    </p>

    <p v-if="!lastVisitedRepos.length" class="hint">
      Open one of your repositories in Remanso first, then share again.
    </p>
    <template v-else>
      <div class="repo">
        <label class="label" for="share-quote-repo">Repository</label>
        <select
          id="share-quote-repo"
          v-model="selectedKey"
          class="select w-full"
        >
          <option
            v-for="r in lastVisitedRepos"
            :key="repoKey(r)"
            :value="repoKey(r)"
          >
            {{ repoKey(r) }}
          </option>
        </select>
      </div>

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
        <span class="loading loading-spinner loading-sm"></span>
        Loading notes…
      </p>
    </template>
  </main>
</template>

<style scoped lang="scss">
.share-quote {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: min(100%, 40rem);
  margin: 0 auto;
  padding: 1.5rem 1rem 3rem;
}

.heading {
  margin: 0;
  font-size: 1.5rem;
  line-height: 1.2;
}

// The passage reads the way it will in the note: a blockquote rule.
.passage {
  margin: 0;
  padding: 0.25rem 0 0.25rem 1rem;
  border-left: 3px solid var(--link-accent);
  font-style: italic;
  white-space: pre-line;
  max-height: 12rem;
  overflow-y: auto;
}

.hint {
  margin: 0;
  font-size: 0.9375rem;
  opacity: 0.8;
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
</style>
