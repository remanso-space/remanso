<script lang="ts" setup>
import { useResizeObserver } from "@vueuse/core"
import { nextTick, ref, watch } from "vue"

const props = defineProps<{
  canAttachAudio: boolean
  busy: boolean
  dirty: boolean
}>()

const emit = defineEmits<{
  image: [file: File]
  audio: [file: File]
  record: []
  youtube: []
  quote: []
  save: []
}>()

const imageInput = ref<HTMLInputElement | null>(null)
const audioInput = ref<HTMLInputElement | null>(null)

// Labels drop when the toolbar itself is too narrow for them, not the
// viewport: a stacked pane is narrow on a wide screen too, and the tools then
// slid under the commit button. The labelled width is only measurable while
// the labels show, so it is kept for when they are hidden.
const toolbar = ref<HTMLElement | null>(null)
const tools = ref<HTMLElement | null>(null)
const commit = ref<HTMLElement | null>(null)
const compact = ref(false)
let labelledWidth = 0

const fit = () => {
  if (!toolbar.value || !tools.value || !commit.value) return
  if (!compact.value) {
    const gap = parseFloat(getComputedStyle(toolbar.value).columnGap) || 0
    labelledWidth =
      tools.value.scrollWidth + gap + commit.value.getBoundingClientRect().width
  }
  compact.value = toolbar.value.clientWidth < labelledWidth
}

useResizeObserver(toolbar, fit)

watch(
  () => props.canAttachAudio,
  async () => {
    compact.value = false
    await nextTick()
    fit()
  }
)

// Clearing the input is what lets the same file be picked twice in a row —
// without it a re-pick fires no change event.
const pick = (event: Event, emitFile: (file: File) => void) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (file) emitFile(file)
}
</script>

<template>
  <div ref="toolbar" class="edit-toolbar" :class="{ compact }">
    <div ref="tools" class="tools">
      <button
        type="button"
        class="btn btn-sm btn-ghost"
        :title="busy ? 'Uploading…' : 'Insert image'"
        :disabled="busy"
        @click="imageInput?.click()"
      >
        <span v-if="busy" class="loading loading-spinner loading-xs"></span>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          class="icon icon-tabler icon-tabler-photo-plus"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M15 8h.01" />
          <path
            d="M12.5 21h-6.5a3 3 0 0 1 -3 -3v-12a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v6.5"
          />
          <path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l4 4" />
          <path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l2 2" />
          <path d="M16 19h6" />
          <path d="M19 16v6" />
        </svg>
        <span class="label">Image</span>
      </button>
      <input
        ref="imageInput"
        type="file"
        accept="image/*"
        class="hidden-input"
        @change="pick($event, (file) => emit('image', file))"
      />

      <button
        type="button"
        class="btn btn-sm btn-ghost"
        title="Embed a YouTube video from the clipboard"
        :disabled="busy"
        @click="emit('youtube')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="icon icon-tabler icon-tabler-brand-youtube"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path
            d="M2 8a4 4 0 0 1 4 -4h12a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-12a4 4 0 0 1 -4 -4v-8z"
          />
          <path d="M10 9l5 3l-5 3z" />
        </svg>
        <span class="label">YouTube</span>
      </button>

      <button
        type="button"
        class="btn btn-sm btn-ghost"
        title="Quote a passage from the clipboard"
        :disabled="busy"
        @click="emit('quote')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="icon icon-tabler icon-tabler-quote"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path
            d="M10 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"
          />
          <path
            d="M19 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"
          />
        </svg>
        <span class="label">Quote</span>
      </button>

      <template v-if="canAttachAudio">
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          :title="busy ? 'Uploading…' : 'Attach an audio file'"
          :disabled="busy"
          @click="audioInput?.click()"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="icon icon-tabler icon-tabler-music-plus"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path stroke="none" d="M0 0h24v24H0z" fill="none" />
            <path d="M12 17a3 3 0 1 0 -6 0a3 3 0 0 0 6 0" />
            <path d="M12 17v-13h7v4h-7" />
            <path d="M16 19h6" />
            <path d="M19 16v6" />
          </svg>
          <span class="label">Audio</span>
        </button>
        <input
          ref="audioInput"
          type="file"
          accept="audio/*"
          class="hidden-input"
          @change="pick($event, (file) => emit('audio', file))"
        />

        <button
          type="button"
          class="btn btn-sm btn-ghost"
          title="Record audio"
          :disabled="busy"
          @click="emit('record')"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="icon icon-tabler icon-tabler-microphone"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path stroke="none" d="M0 0h24v24H0z" fill="none" />
            <path
              d="M9 2m0 3a3 3 0 0 1 3 -3h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3z"
            />
            <path d="M5 10a7 7 0 0 0 14 0" />
            <path d="M8 21l8 0" />
            <path d="M12 17l0 4" />
          </svg>
          <span class="label">Record</span>
        </button>
      </template>
    </div>

    <!-- Leaving edit mode commits only when something changed, so the button
         says which of the two it will do rather than promising a save. -->
    <button
      ref="commit"
      type="button"
      class="btn btn-sm commit"
      :class="dirty ? 'btn-primary' : 'btn-outline btn-primary'"
      :title="
        dirty ? 'Save and leave edit mode (Esc)' : 'Leave edit mode (Esc)'
      "
      aria-keyshortcuts="Escape"
      :disabled="busy"
      @click="emit('save')"
    >
      <svg
        v-if="dirty"
        xmlns="http://www.w3.org/2000/svg"
        class="icon icon-tabler icon-tabler-device-floppy"
        width="20"
        height="20"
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
          d="M6 4h10l4 4v10a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2"
        />
        <path d="M12 14m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
        <path d="M14 4l0 4l-6 0l0 -4" />
      </svg>
      <svg
        v-else
        xmlns="http://www.w3.org/2000/svg"
        class="icon icon-tabler icon-tabler-check"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M5 12l5 5l10 -10" />
      </svg>
      <span>{{ dirty ? "Save" : "Done" }}</span>
    </button>
  </div>
</template>

<style lang="scss" scoped>
.edit-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  // Long notes scroll a long way; the toolbar following the caret down is the
  // point of moving it out of the header.
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.25rem 0;
  background-color: var(--color-base-100);
  // The toolbar settles down out of the title bar the Edit button sat in, so
  // Done reads as where that button went. The pane around it carries the fade.
  transition: transform var(--dur-base) var(--ease-out);

  @starting-style {
    transform: translateY(-6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .edit-toolbar {
    transition: none;
  }
}

.hidden-input {
  display: none;
}

svg {
  color: var(--link-accent);
}

.tools {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
  // Last resort when even the icons do not fit: scroll rather than hide a
  // tool under the commit button.
  overflow-x: auto;
}

// The commit button carries its own ink from DaisyUI's primary pair (measured
// 5.3:1 by day, 9.7:1 at night), not the accent the insert tools use.
.commit {
  flex-shrink: 0;

  svg {
    color: currentColor;
  }
}

// Fingers need a 44px target; btn-sm is 32px.
@media (pointer: coarse) {
  .btn {
    min-height: 2.75rem;
    min-width: 2.75rem;
  }
}

// Insert labels go icon-only when they do not fit (see fit). The commit
// button keeps its word: a bare floppy is the ambiguity this button replaces.
.compact .label {
  display: none;
}
</style>
