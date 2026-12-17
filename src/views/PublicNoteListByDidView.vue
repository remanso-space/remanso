<script setup lang="ts">
import { computedAsync } from "@vueuse/core"
import { computed, ref, watch } from "vue"

import FollowAuthorFeeds from "@/components/FollowAuthorFeeds.vue"
import HomeButton from "@/components/HomeButton.vue"
import PublicNoteList from "@/components/PublicNoteList.vue"
import SkeletonLoader from "@/components/SkeletonLoader.vue"
import { usePublicNoteList } from "@/hooks/usePublicNoteList.hook"
import { getAuthor } from "@/modules/atproto/getAuthor"
import { isHandle, resolvePubDid } from "@/modules/atproto/resolvePubDid"
import { fromShortDid } from "@/modules/atproto/shortDid"

const props = defineProps<{ shortDid: string }>()

// `/pub/apoena.dev` names the author by handle, which takes a lookup; a short
// DID is known at once. Undefined while the lookup runs, null if it finds nobody.
const handleDid = ref<string | null>()
watch(
  () => props.shortDid,
  async (param) => {
    handleDid.value = undefined
    if (isHandle(param)) handleDid.value = await resolvePubDid(param)
  },
  { immediate: true }
)
const did = computed(() =>
  isHandle(props.shortDid)
    ? (handleDid.value ?? undefined)
    : fromShortDid(props.shortDid)
)
const unknownHandle = computed(
  () => isHandle(props.shortDid) && handleDid.value === null
)

const { notes, isLoading, canLoadMore, onLoadMore, error, hasLoaded, retry } =
  usePublicNoteList({ did })

const author = computedAsync(async () =>
  did.value ? getAuthor(did.value) : null
)
</script>

<template>
  <main class="public-note-list-view">
    <div class="header">
      <home-button />
      <h1 v-if="author">{{ author.handle }}</h1>
      <h1 v-else-if="unknownHandle">{{ shortDid }}</h1>
      <div v-else class="skeleton h-8 w-40"></div>
      <follow-author-feeds v-if="did" :did="did" :handle="author?.handle" />
    </div>
    <!-- Mounted once the author is known (a handle takes a lookup), then
         kept: unmounting it for each page would lose the scroll position and
         re-arm the infinite scroll. Without an author it would list everyone's
         notes. -->
    <PublicNoteList
      v-if="did"
      :notes="notes"
      :can-load-more="canLoadMore"
      :on-load-more="onLoadMore"
    >
      <template #meta="{ note }">
        <span v-if="note.publishedAt">
          {{ new Date(note.publishedAt).toLocaleDateString() }}
        </span>
      </template>
    </PublicNoteList>
    <skeleton-loader
      v-if="isLoading && notes.length === 0"
      class="skeleton-list"
    />
    <p v-if="unknownHandle" class="list-state">
      No Remanso author goes by {{ shortDid }}.
    </p>
    <div v-else-if="error" class="list-state">
      <p>Couldn't load public notes. Check your connection.</p>
      <button class="btn retry" @click="retry">Try again</button>
    </div>
    <p v-else-if="hasLoaded && notes.length === 0" class="list-state">
      No published notes yet.
    </p>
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
    /* Anchors the follow panel, which spans the header on a phone. */
    position: relative;
    margin-top: 1rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .skeleton-list,
  .list-state {
    width: 100%;
    max-width: 42rem;
    margin-inline: auto;
  }

  .list-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding: 2rem 0;
    text-align: center;
  }

  h1 {
    flex: 1;
    text-align: center;
    margin-bottom: 0;
  }

  @media screen and (min-width: 769px) {
    overflow-y: auto;
  }
}
</style>
