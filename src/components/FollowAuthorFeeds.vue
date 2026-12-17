<script lang="ts" setup>
import { computedAsync } from "@vueuse/core"
import { computed } from "vue"

import {
  hasRecordings,
  notesFeedUrl,
  pororocaFindUrl,
  recordingsFeedUrl
} from "@/modules/atproto/authorFeeds"
import { copyLink } from "@/utils/copyLink"

const props = defineProps<{ did: string; handle?: string }>()

const withRecordings = computedAsync(
  async () => hasRecordings(props.did),
  false
)

const feeds = computed(() => [
  {
    key: "notes",
    title: "Notes",
    hint: "Articles, in any feed reader",
    url: notesFeedUrl(props.did)
  },
  ...(withRecordings.value
    ? [
        {
          key: "recordings",
          title: "Recordings",
          hint: "A podcast, in any podcast app",
          url: recordingsFeedUrl(props.did)
        }
      ]
    : [])
])

const label = computed(() =>
  props.handle ? `Follow @${props.handle} in a reader` : "Follow in a reader"
)
</script>

<template>
  <div class="dropdown dropdown-end follow-author-feeds">
    <div
      tabindex="0"
      role="button"
      class="btn btn-ghost btn-circle follow-trigger"
      :title="label"
      :aria-label="label"
    >
      <!-- Tabler: rss -->
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M5 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
        <path d="M4 4a16 16 0 0 1 16 16" />
        <path d="M4 11a9 9 0 0 1 9 9" />
      </svg>
    </div>
    <div
      tabindex="0"
      class="dropdown-content feeds-panel bg-base-100 rounded-box shadow-lg"
    >
      <p class="panel-title">{{ label }}</p>
      <section
        v-for="feed in feeds"
        :key="feed.key"
        class="feed"
        :data-feed="feed.key"
      >
        <h2 class="feed-title">{{ feed.title }}</h2>
        <p class="feed-hint">{{ feed.hint }}</p>
        <div class="feed-actions">
          <a
            class="btn btn-sm btn-ghost action"
            :href="pororocaFindUrl(feed.url)"
            target="_blank"
            rel="noopener"
          >
            Open in Pororoca
          </a>
          <button
            type="button"
            class="btn btn-sm btn-ghost action"
            @click="copyLink(feed.url, `${feed.title} feed`)"
          >
            Copy feed link
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped lang="scss">
.follow-trigger {
  color: var(--link-accent);
}

.feeds-panel {
  z-index: 10;
  width: min(20rem, calc(100vw - 2rem));
  margin-top: 0.5rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.panel-title {
  margin: 0;
  font-weight: 600;
}

.feed {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;

  & + .feed {
    padding-top: 1rem;
    border-top: 1px solid var(--color-base-300);
  }
}

.feed-title {
  margin: 0;
  font-size: 1rem;
}

.feed-hint {
  margin: 0;
  font-size: 0.875rem;
  opacity: 0.8;
}

.feed-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.action {
  min-height: 2.75rem;
  color: var(--link-accent);
}
</style>
