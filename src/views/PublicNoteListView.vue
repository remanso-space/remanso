<script setup lang="ts">
import { computedAsync } from "@vueuse/core"
import { computed } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"
import { useRoute, useRouter } from "vue-router"

import HomeButton from "@/components/HomeButton.vue"
import NoteByline from "@/components/NoteByline.vue"
import ProfileModal from "@/components/ProfileModal.vue"
import PublicNoteList from "@/components/PublicNoteList.vue"
import UserPill from "@/components/UserPill.vue"
import { useFollowingNoteList } from "@/hooks/useFollowingNoteList.hook"
import { useFollows } from "@/hooks/useFollows.hook"
import { usePublicNoteList } from "@/hooks/usePublicNoteList.hook"
import { getAuthorProfiles } from "@/modules/atproto/getAuthorProfile"

const route = useRoute()
const router = useRouter()

const { did, isLoggedIn } = useAtprotoLogin()
const {
  follows,
  loaded: followsLoaded,
  error: followsError,
  reload: reloadFollows
} = useFollows(did)

const tab = computed<"all" | "following">({
  get: () => (route.query.tab === "following" ? "following" : "all"),
  set: (value) =>
    router.replace({
      query: { ...route.query, tab: value === "all" ? undefined : value }
    })
})

const TABS = [
  { value: "all", label: "All" },
  { value: "following", label: "Following" }
] as const

const followingEnabled = computed(() => tab.value === "following")

const all = usePublicNoteList()
const following = useFollowingNoteList(follows, followingEnabled)

const current = computed(() => (tab.value === "all" ? all : following))

// Avatars and display names for the bylines, fetched as pages arrive; the
// cache makes the authors already on screen free.
const profiles = computedAsync(
  async () =>
    getAuthorProfiles(current.value.notes.value.map((note) => note.did)),
  new Map()
)

// The following feed is never asked when the follows themselves failed or are
// empty, so those two cases have to be read off the follows.
const listError = computed(() =>
  tab.value === "following" && followsError.value
    ? followsError.value
    : current.value.error.value
)
const listEmpty = computed(() =>
  tab.value === "following" && followsLoaded.value && follows.value.size === 0
    ? true
    : current.value.hasLoaded.value && current.value.notes.value.length === 0
)
const retryList = () =>
  tab.value === "following" && followsError.value
    ? reloadFollows()
    : current.value.retry()

const openProfile = () => {
  ;(document.getElementById("profile_modal") as HTMLDialogElement)?.showModal()
}
</script>

<template>
  <main class="public-note-list-view">
    <header class="header">
      <home-button />
      <user-pill @click="openProfile" />
    </header>

    <div class="intro">
      <h1>Public notes</h1>
      <div
        v-if="isLoggedIn"
        role="tablist"
        aria-label="Whose notes"
        class="tabs tabs-border"
      >
        <button
          v-for="option in TABS"
          :key="option.value"
          type="button"
          role="tab"
          class="tab"
          :class="{ 'tab-active': tab === option.value }"
          :aria-selected="tab === option.value"
          @click="tab = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <PublicNoteList
      v-if="tab === 'all'"
      :notes="all.notes.value"
      :can-load-more="all.canLoadMore.value"
      :on-load-more="all.onLoadMore"
    >
      <template #meta="{ note }">
        <note-byline
          :did="note.did"
          :handle="all.getAuthor(note.did)"
          :profile="profiles.get(note.did)"
          :date="note.publishedAt"
        />
      </template>
    </PublicNoteList>

    <PublicNoteList
      v-else
      :notes="following.notes.value"
      :can-load-more="following.canLoadMore.value"
      :on-load-more="following.onLoadMore"
    >
      <template #meta="{ note }">
        <note-byline
          :did="note.did"
          :handle="following.getAuthor(note.did)"
          :profile="profiles.get(note.did)"
          :date="note.publishedAt"
        />
      </template>
    </PublicNoteList>

    <div v-if="listError" class="list-state">
      <p>Couldn't load public notes. Check your connection.</p>
      <button class="btn retry" @click="retryList">Try again</button>
    </div>
    <p v-else-if="listEmpty" class="list-state">
      {{
        tab === "all"
          ? "No published notes yet."
          : "Nobody you follow has published yet."
      }}
    </p>

    <profile-modal />
  </main>
</template>

<style scoped lang="scss">
.public-note-list-view {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding-left: 1rem;
  padding-right: 1rem;

  .header {
    margin-top: 0.5rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
  }

  .list-state {
    width: 100%;
    max-width: 42rem;
    margin-inline: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding: 2rem 0;
    text-align: center;
  }

  .intro {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    width: 100%;
    max-width: 42rem;
    margin: 1rem auto 1.5rem;
  }

  h1 {
    margin: 0;
    line-height: 1.15;
  }

  .tab {
    min-height: 2.75rem;
  }

  @media screen and (min-width: 769px) {
    overflow-y: auto;
  }
}
</style>
