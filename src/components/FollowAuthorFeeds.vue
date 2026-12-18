<script lang="ts" setup>
import { computedAsync } from "@vueuse/core"
import { computed, ref } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"

import {
  hasRecordings,
  notesFeedUrl,
  pororocaFindUrl,
  recordingsFeedUrl
} from "@/modules/atproto/authorFeeds"
import { copyLink } from "@/utils/copyLink"

import FeedTitlesDialog from "./FeedTitlesDialog.vue"

const props = defineProps<{
  did: string
  handle?: string
  /** A "Subscribe" button with text, opening below its centre, instead of the bare icon. */
  labelled?: boolean
}>()

const withRecordings = computedAsync(
  async () => hasRecordings(props.did),
  false
)

// Tabler: article, microphone-2
const ICONS = {
  notes: [
    "M3 6a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -12",
    "M7 8h10",
    "M7 12h10",
    "M7 16h10"
  ],
  recordings: [
    "M15 12.9a5 5 0 1 0 -3.902 -3.9",
    "M15 12.9l-3.902 -3.899l-7.513 8.584a2 2 0 1 0 2.83 2.83l8.585 -7.515z"
  ]
}

const feeds = computed(() => [
  {
    key: "notes" as const,
    title: "Notes",
    hint: "New notes arrive as articles in Pororoca or any feed reader.",
    url: notesFeedUrl(props.did)
  },
  ...(withRecordings.value
    ? [
        {
          key: "recordings" as const,
          title: "Recordings",
          hint: "New recordings arrive as episodes in Pororoca or any podcast app.",
          url: recordingsFeedUrl(props.did)
        }
      ]
    : [])
])

const { did: viewerDid, displayName } = useAtprotoLogin()
const isAuthor = computed(() => viewerDid.value === props.did)
const editingTitles = ref(false)

const label = computed(() =>
  props.handle
    ? `Subscribe to @${props.handle} in a reader`
    : "Subscribe in a reader"
)

// The panel is a focus dropdown: it shows while focus is inside. Esc closes it
// and hands focus back to the trigger, which then has to be pressed to reopen.
const trigger = ref<HTMLElement>()
const dismissed = ref(false)
const dismiss = () => {
  if (editingTitles.value) return
  dismissed.value = true
  trigger.value?.focus()
}
const reopen = () => (dismissed.value = false)
const onFocusOut = (event: FocusEvent) => {
  const root = event.currentTarget as HTMLElement
  if (!root.contains(event.relatedTarget as Node | null)) reopen()
}
</script>

<template>
  <div
    class="dropdown follow-author-feeds"
    :class="[
      labelled ? 'dropdown-center' : 'dropdown-end',
      { 'dropdown-close': dismissed }
    ]"
    @keydown.esc="dismiss"
    @focusout="onFocusOut"
  >
    <div
      ref="trigger"
      tabindex="0"
      role="button"
      class="btn follow-trigger"
      :class="labelled ? 'follow-labelled' : 'btn-ghost btn-circle'"
      :title="label"
      :aria-label="label"
      @click="reopen"
      @keydown.enter.prevent="reopen"
      @keydown.space.prevent="reopen"
    >
      <!-- Tabler: rss -->
      <svg
        xmlns="http://www.w3.org/2000/svg"
        :width="labelled ? 20 : 26"
        :height="labelled ? 20 : 26"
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
      <span v-if="labelled">Subscribe</span>
    </div>
    <div tabindex="0" class="dropdown-content feeds-panel">
      <p class="panel-title">{{ label }}</p>
      <ul class="feed-list">
        <li
          v-for="feed in feeds"
          :key="feed.key"
          class="feed"
          :data-feed="feed.key"
        >
          <svg
            class="feed-icon"
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path stroke="none" d="M0 0h24v24H0z" fill="none" />
            <path v-for="d in ICONS[feed.key]" :key="d" :d="d" />
          </svg>
          <div class="feed-body">
            <p class="feed-title">{{ feed.title }}</p>
            <p class="feed-hint">{{ feed.hint }}</p>
            <div class="feed-actions">
              <a
                class="btn btn-sm action action-open"
                :href="pororocaFindUrl(feed.url)"
                target="_blank"
                rel="noopener"
              >
                Open in Pororoca
              </a>
              <button
                type="button"
                class="btn btn-sm btn-ghost action action-copy"
                :aria-label="`Copy the ${feed.title} feed link`"
                @click="copyLink(feed.url, `${feed.title} feed`)"
              >
                <!-- Tabler: copy -->
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                  <path
                    d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z"
                  />
                  <path
                    d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"
                  />
                </svg>
                Copy link
              </button>
            </div>
          </div>
        </li>
      </ul>
      <button
        v-if="isAuthor"
        type="button"
        class="btn btn-sm btn-ghost edit-titles"
        @click="editingTitles = true"
      >
        <!-- Tabler: pencil -->
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" />
          <path d="M13.5 6.5l4 4" />
        </svg>
        Edit feed titles
      </button>
    </div>
    <FeedTitlesDialog
      v-if="isAuthor"
      v-model:open="editingTitles"
      :did="did"
      :name="displayName || handle || 'You'"
      :handle="handle"
    />
  </div>
</template>

<style scoped lang="scss">
.follow-trigger {
  color: var(--link-accent);
}

.follow-labelled {
  min-height: 2.75rem;
  gap: 0.5rem;
  padding-inline: 1.25rem;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 9999px;
  font-size: 1rem;
  font-weight: 600;

  &:hover {
    background: color-mix(in oklab, var(--link-accent) 10%, transparent);
  }
}

.feeds-panel {
  /* Lifted off the page on every theme: a dark theme's base-200/300 are darker
     than its base-100, so the surface mixes toward the text colour instead. */
  --panel-bg: color-mix(
    in oklab,
    var(--color-base-100) 93%,
    var(--color-base-content)
  );
  --panel-line: color-mix(in oklab, var(--color-base-content) 14%, transparent);

  z-index: 20;
  width: 22rem;
  margin-top: 0.5rem;
  padding: 1rem 1rem 0.5rem;
  background: var(--panel-bg);
  border: 1px solid var(--panel-line);
  border-radius: var(--radius-box);
  box-shadow: 0 18px 40px -12px rgb(0 0 0 / 45%);
  font-size: 1rem;
  line-height: 1.4;
  text-align: start;
}

.panel-title {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  opacity: 0.8;
  overflow-wrap: anywhere;
}

.feed-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.feed {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.75rem;
  padding: 0.75rem 0;

  & + .feed {
    border-top: 1px solid var(--panel-line);
  }
}

.feed-icon {
  margin-top: 0.1rem;
  color: var(--link-accent);
}

.feed-body {
  min-width: 0;
}

.feed-title {
  margin: 0;
  font-weight: 600;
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
  margin-top: 0.625rem;
}

.action {
  min-height: 2.75rem;
  font-size: 0.875rem;
  font-weight: 500;
}

.action-open {
  color: var(--link-accent);
  background: transparent;
  border: 1px solid currentColor;
}

.edit-titles {
  width: 100%;
  min-height: 2.75rem;
  margin-bottom: 0.5rem;
  border-top: 1px solid var(--panel-line);
  border-radius: 0;
  font-size: 0.875rem;
  font-weight: 500;
  gap: 0.375rem;
}

.action-copy {
  gap: 0.375rem;
  padding-inline: 0.5rem;
}

/* On a phone the panel takes the header's full width: anchored to the icon it
   left a strip of the list showing at its side. The masthead is the positioned
   ancestor there (see PublicNoteListByDidView). */
@media (max-width: 640px) {
  .follow-author-feeds {
    position: static;
  }

  .feeds-panel {
    width: auto;
    inset-inline: 0;
  }
}
</style>
