<script lang="ts" setup>
import { computed, onMounted, ref, useTemplateRef, watch } from "vue"

import { searchNotes } from "@/utils/fuzzyNoteSearch"
import { filenameToNoteTitle } from "@/utils/noteTitle"

const props = defineProps<{ paths: string[]; recent: string[] }>()

const emit = defineEmits<{ pick: [path: string] }>()

const query = ref("")
const highlighted = ref(0)
const input = useTemplateRef<HTMLInputElement>("input")

const showingRecent = computed(() => query.value.trim() === "")

const results = computed(() => {
  if (!showingRecent.value) return searchNotes(props.paths, query.value)
  const existing = new Set(props.paths)
  return props.recent.filter((path) => existing.has(path))
})

watch(results, () => {
  highlighted.value = 0
})

const title = (path: string) =>
  filenameToNoteTitle(
    path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "")
  )
const folder = (path: string) =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : ""

const move = (step: number) => {
  const count = results.value.length
  if (!count) return
  highlighted.value = (highlighted.value + step + count) % count
}

const pickHighlighted = () => {
  const path = results.value[highlighted.value]
  if (path) emit("pick", path)
}

onMounted(() => input.value?.focus())
</script>

<template>
  <div class="note-picker">
    <label class="input w-full search">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="icon icon-tabler icon-tabler-search"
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
        <path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" />
        <path d="M21 21l-6 -6" />
      </svg>
      <input
        ref="input"
        v-model="query"
        type="search"
        inputmode="search"
        autocomplete="off"
        aria-label="Search a note"
        placeholder="Book title, author…"
        aria-controls="note-picker-results"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="pickHighlighted"
      />
    </label>

    <p v-if="showingRecent && results.length" class="caption">
      Recently quoted
    </p>
    <ul id="note-picker-results" class="results">
      <li v-for="(path, i) in results" :key="path">
        <button
          type="button"
          class="result"
          :class="{ highlighted: i === highlighted }"
          :aria-current="i === highlighted ? 'true' : undefined"
          @click="emit('pick', path)"
          @mouseenter="highlighted = i"
        >
          <span class="title">{{ title(path) }}</span>
          <span v-if="folder(path)" class="folder">{{ folder(path) }}</span>
        </button>
      </li>
    </ul>
    <p v-if="!showingRecent && !results.length" class="caption">
      No note matches “{{ query.trim() }}”.
    </p>
  </div>
</template>

<style scoped lang="scss">
.note-picker {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.search {
  font-size: 1rem;
  min-height: 2.75rem;

  svg {
    opacity: 0.6;
  }
}

.caption {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  opacity: 0.75;
}

.results {
  margin: 0;
  padding: 0;
  list-style: none;
}

.result {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.375rem 0.75rem;
  border-radius: var(--radius-field);
  text-align: left;
  cursor: pointer;

  &.highlighted {
    background-color: var(--color-base-200);
  }

  &:focus-visible {
    outline: 2px solid var(--link-accent);
    outline-offset: -2px;
  }
}

.title {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.folder {
  font-size: 0.8125rem;
  opacity: 0.75;
  overflow-wrap: anywhere;
}
</style>
