<script lang="ts" setup>
import { computed } from "vue"
import { useRoute } from "vue-router"

import RecordingPlayer from "@/components/RecordingPlayer.vue"
import SkeletonLoader from "@/components/SkeletonLoader.vue"
import { useATProtoLinks } from "@/hooks/useATProtoLinks.hook"
import { useMarkdownPostRender } from "@/hooks/useMarkdownPostRender.hook"
import { useNoteOverlay } from "@/hooks/useNoteOverlay.hook"
import { usePublicNoteRecord } from "@/hooks/usePublicNoteRecord.hook"
import { useRouteQueryStackedNotes } from "@/hooks/useRouteQueryStackedNotes.hook"
import { fromShortDid } from "@/modules/atproto/shortDid"

const props = defineProps<{
  didrkey: string
  index: number
}>()

const didrkey = computed(() => props.didrkey)
const did = computed(() => fromShortDid(props.didrkey.split("-")[0]))
const rkey = computed(() => props.didrkey.split("-")[1])
const classNameId = computed(() => didrkey.value.replaceAll(":", "-"))

const index = computed(() => props.index)

const {
  author,
  noteNotFound,
  loadFailed,
  retry,
  title,
  content,
  recording,
  recordingAtUri,
  showRecording
} = usePublicNoteRecord(did, rkey)

const className = computed(() => `stacked-note-${props.index}`)
const titleClassName = computed(() => `title-${className.value}`)

const route = useRoute()
const mainNoteId = computed(
  () => `${route.params.shortDid}-${route.params.rkey}`
)

const { scrollToFocusedNote } = useRouteQueryStackedNotes()
const { listenToClick } = useATProtoLinks(className.value, {
  currentAtUri: didrkey,
  mainNoteId
})
const { displayNoteOverlay } = useNoteOverlay(className.value, index)

useMarkdownPostRender(content, () => `.note-${classNameId.value}`, {
  onReady: () => listenToClick(),
  tikz: true,
  macroplan: true
})
</script>

<template>
  <div
    class="stacked-note"
    :class="{
      [className]: true,
      overlay: displayNoteOverlay,
      [`note-${classNameId}`]: true
    }"
  >
    <a
      class="title-stacked-note-link"
      @click.prevent="scrollToFocusedNote({ noteId: didrkey })"
    >
      <div
        class="title-stacked-note breadcrumbs text-sm"
        :class="titleClassName"
      >
        <span v-if="author">{{ author.handle }}&nbsp;•&nbsp;</span> {{ title }}
      </div>
    </a>
    <section class="text-content">
      <!-- Inside the section rather than above it so the player lines up with
           the body's padding, and ahead of the content chain so it stays
           between the title and the body without breaking the v-else-if. -->
      <recording-player
        v-if="showRecording"
        :at-uri="recordingAtUri"
        :alt="title ?? ''"
        :recording="recording"
      />
      <p v-if="noteNotFound" class="note-gone">
        This note is no longer published.
      </p>
      <div v-else-if="loadFailed" class="note-gone">
        <p>Couldn't load this note. Check your connection.</p>
        <button class="btn btn-sm retry" @click="retry">Try again</button>
      </div>
      <div class="note-content" v-else-if="content" v-html="content"></div>
      <skeleton-loader v-else />
    </section>
  </div>
</template>

<style lang="scss" scoped>
$border-color: rgba(18, 19, 58, 0.2);

.stacked-note {
  padding: 0 1.5rem 1rem;
  background-color: var(--color-base-100);
  color: var(--color-base-content);
  scrollbar-width: none;

  &.overlay {
    box-shadow: -3px 0 0.4em $border-color;
  }

  section {
    padding: 0 0.5rem;
  }
}

.note-gone {
  margin-top: 3rem;
  opacity: 0.7;
}

.offline-ready {
  position: absolute;
  top: 1rem;
  right: 1rem;
}

.title-stacked-note {
  background-color: var(--color-base-100);
  color: var(--color-base-content);
  font-size: 0.8em;

  ul,
  li {
    margin-top: 0;
    margin-bottom: 0;
    padding-left: 0;
    text-decoration: none;
  }
}

.text-content {
  flex: 1;
  scrollbar-width: none;

  div {
    height: 100%;
  }
}

.action {
  float: right;
  margin: 0.2rem;

  img {
    vertical-align: bottom;
  }
}

@media screen and (max-width: 768px) {
  .stacked-note {
    padding: 0 0.75rem 1rem;

    section {
      padding: 1rem 0;
      overflow-x: auto;
    }

    .note-content {
      padding: 0;
      scrollbar-width: none;
    }
  }
}

@media screen and (min-width: 769px) {
  .stacked-note {
    border-top: 0;
    border-left: 1px solid $border-color;
    position: sticky;
    top: 0;
  }

  .title-stacked-note {
    padding: 0 1rem;
    transform-origin: 0 0;
    transform: rotate(90deg);
  }

  a {
    white-space: nowrap;
  }
}

@media print {
  .stacked-note {
    break-after: always;

    &.overlay {
      box-shadow: none;
    }
  }
}
</style>
