<script setup lang="ts">
import { computedAsync, useTitle } from "@vueuse/core"
import { computed, ref, watch } from "vue"

import FollowAuthorFeeds from "@/components/FollowAuthorFeeds.vue"
import HomeButton from "@/components/HomeButton.vue"
import PublicNoteList from "@/components/PublicNoteList.vue"
import SkeletonLoader from "@/components/SkeletonLoader.vue"
import { usePublicNoteList } from "@/hooks/usePublicNoteList.hook"
import { getAuthor } from "@/modules/atproto/getAuthor"
import { getAuthorProfile } from "@/modules/atproto/getAuthorProfile"
import { describeStats, getAuthorStats } from "@/modules/atproto/getAuthorStats"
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
const profile = computedAsync(async () =>
  did.value ? getAuthorProfile(did.value) : null
)

const handle = computed(() => author.value?.handle)
const displayName = computed(
  () => profile.value?.displayName || handle.value || props.shortDid
)
const initial = computed(() => (displayName.value[0] ?? "?").toUpperCase())
const stats = computedAsync(async () =>
  did.value ? getAuthorStats(did.value) : null
)
const statsLine = computed(() =>
  stats.value?.notes ? describeStats(stats.value, "en-GB") : undefined
)

// A Bluesky CDN link can go stale: drop the image rather than show a broken one.
const avatarFailed = ref(false)
const bannerFailed = ref(false)
watch(did, () => {
  avatarFailed.value = false
  bannerFailed.value = false
})
const showAvatar = computed(
  () => !!profile.value?.avatar && !avatarFailed.value
)
const showBanner = computed(
  () => !!profile.value?.banner && !bannerFailed.value
)

useTitle(() =>
  author.value || unknownHandle.value
    ? `${displayName.value} on Remanso`
    : undefined
)
</script>

<template>
  <main class="public-note-list-view">
    <div class="header">
      <home-button />
    </div>
    <header class="masthead" :class="{ 'has-banner': showBanner }">
      <img
        v-if="showBanner"
        :src="profile?.banner"
        alt=""
        width="1500"
        height="500"
        class="masthead-banner"
        @error="bannerFailed = true"
      />
      <template v-if="author || unknownHandle">
        <img
          v-if="showAvatar"
          :src="profile?.avatar"
          alt=""
          width="96"
          height="96"
          class="masthead-avatar"
          @error="avatarFailed = true"
        />
        <span
          v-else-if="author"
          class="masthead-avatar masthead-initial"
          aria-hidden="true"
        >
          {{ initial }}
        </span>
        <h1>{{ displayName }}</h1>
        <p v-if="handle && displayName !== handle" class="masthead-handle">
          @{{ handle }}
        </p>
        <p v-if="statsLine" class="masthead-stats">{{ statsLine }}</p>
        <p v-if="profile?.description" class="masthead-bio">
          {{ profile.description }}
        </p>
        <follow-author-feeds
          v-if="did"
          class="masthead-follow"
          :did="did"
          :handle="handle"
          labelled
        />
      </template>
      <template v-else>
        <div class="masthead-avatar skeleton"></div>
        <div class="skeleton h-8 w-40"></div>
      </template>
    </header>
    <!-- Mounted once the author is known (a handle takes a lookup), then
         kept: unmounting it for each page would lose the scroll position and
         re-arm the infinite scroll. Without an author it would list everyone's
         notes. -->
    <PublicNoteList
      v-if="did"
      :notes="notes"
      :can-load-more="canLoadMore"
      :on-load-more="onLoadMore"
      group-by-month
    />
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

  .masthead {
    --avatar-size: clamp(4.5rem, 18vw, 6rem);

    /* Anchors the follow panel, which spans the masthead on a phone. */
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    max-width: 42rem;
    margin: 0 auto 2rem;
    text-align: center;
  }

  .masthead-banner {
    width: 100%;
    height: auto;
    aspect-ratio: 3 / 1;
    border-radius: var(--radius-box);
    object-fit: cover;
  }

  .masthead-avatar {
    position: relative;
    width: var(--avatar-size);
    height: var(--avatar-size);
    margin-bottom: 0.5rem;
    border-radius: 9999px;
    object-fit: cover;
    box-shadow:
      0 0 0 3px var(--color-base-100),
      0 0 0 4px var(--color-base-300);
  }

  .masthead-initial {
    display: grid;
    place-items: center;
    background: var(--color-base-200);
    color: var(--color-base-content);
    font-size: 2.25rem;
  }

  h1 {
    margin: 0;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }

  /* The avatar straddles the banner's lower edge. */
  .has-banner .masthead-avatar {
    margin-top: calc(var(--avatar-size) / -2 - 0.5rem);
  }

  .masthead-stats {
    margin: 0;
    font-size: 0.875rem;
    color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
  }

  .masthead-follow {
    margin-top: 1rem;
  }

  .masthead-handle {
    margin: 0;
    color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
  }

  .masthead-bio {
    max-width: 60ch;
    margin: 0.5rem 0 0;
    line-height: 1.5;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  @media screen and (min-width: 769px) {
    overflow-y: auto;
  }
}
</style>
