<script setup lang="ts">
import { vInfiniteScroll } from "@vueuse/components"
import { computed } from "vue"

import { toShortDid } from "@/modules/atproto/shortDid"
import { PublicNoteListItem } from "@/modules/note/models/Note"
import { slugify } from "@/utils/slugify"

const props = defineProps<{
  notes: PublicNoteListItem[]
  canLoadMore: boolean
  onLoadMore: () => Promise<void>
  /** One author's notes: month headings, and the day beside each title instead of a full date. */
  groupByMonth?: boolean
}>()

defineSlots<{
  meta(props: { note: PublicNoteListItem }): unknown
}>()

const noteDate = (note: PublicNoteListItem) =>
  new Date(note.publishedAt || note.createdAt)

// Dates are midnight UTC for notes published by day: read them in UTC, or a
// reader west of Greenwich sees each note a day early.
const monthKey = (date: Date) =>
  Number.isNaN(date.getTime())
    ? ""
    : `${date.getUTCFullYear()}-${date.getUTCMonth()}`

const monthLabel = (date: Date) =>
  date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  })

type Row =
  | { kind: "month"; key: string; label: string }
  | {
      kind: "note"
      key: string
      note: PublicNoteListItem
      day?: { label: string; datetime: string }
    }

const rows = computed<Row[]>(() => {
  if (!props.groupByMonth) {
    return props.notes.map((note) => ({
      kind: "note",
      key: `${note.did}/${note.rkey}`,
      note
    }))
  }
  const result: Row[] = []
  let current: string | undefined
  for (const note of props.notes) {
    const date = noteDate(note)
    const key = monthKey(date)
    if (key && key !== current) {
      current = key
      result.push({
        kind: "month",
        key: `month-${key}`,
        label: monthLabel(date)
      })
    }
    result.push({
      kind: "note",
      key: `${note.did}/${note.rkey}`,
      note,
      day: key
        ? {
            label: String(date.getUTCDate()),
            datetime: date.toISOString().slice(0, 10)
          }
        : undefined
    })
  }
  return result
})
</script>

<template>
  <ul
    class="list rounded-box shadow-sm"
    :class="{ grouped: groupByMonth }"
    v-infinite-scroll="[onLoadMore, { canLoadMore: () => canLoadMore }]"
  >
    <template v-for="row in rows" :key="row.key">
      <li v-if="row.kind === 'month'" class="month-heading">
        <h2>{{ row.label }}</h2>
      </li>
      <li v-else class="list-row">
        <time v-if="groupByMonth" class="day" :datetime="row.day?.datetime">
          {{ row.day?.label }}
        </time>
        <div class="list-col">
          <router-link
            :to="{
              name: 'PublicNoteView',
              params: {
                shortDid: toShortDid(row.note.did),
                rkey: row.note.rkey,
                slug: slugify(row.note.title)
              }
            }"
            class="btn btn-link"
            >{{ row.note.title }}</router-link
          >
          <p v-if="row.note.excerpt" class="excerpt">
            {{ row.note.excerpt }}
          </p>
          <div v-if="$slots.meta" class="text-xs opacity-80 alias">
            <slot name="meta" :note="row.note" />
          </div>
        </div>
      </li>
    </template>
  </ul>
</template>

<style scoped lang="scss">
ul {
  width: 100%;
  max-width: 42rem;
  margin-inline: auto;
}

li.list-row {
  display: flex;
  gap: 1rem;

  .list-col {
    flex: 1;
    min-width: 0;
  }

  a {
    padding: 0;
    min-height: 0;
    height: auto;
    text-align: left;
    font-size: 1.2rem;
    line-height: 1.5rem;
  }

  .alias {
    text-align: left;
    display: flex;
    justify-content: flex-start;
    margin-top: 0.125rem;
  }
}

.excerpt {
  display: -webkit-box;
  margin: 0.375rem 0 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: color-mix(in oklab, var(--color-base-content) 78%, transparent);
  font-size: 1rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

/* The day sits in a gutter on the title's baseline, so a month reads as a
   column of dates down the left edge. */
.day {
  flex: none;
  width: 1.75rem;
  padding-top: 0.125rem;
  color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
  font-size: 1.2rem;
  line-height: 1.5rem;
  font-variant-numeric: tabular-nums lining-nums;
  text-align: right;
}

.month-heading {
  padding: 1.5rem 1rem 0.25rem;

  &:first-child {
    padding-top: 1rem;
  }

  h2 {
    margin: 0;
    color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
    font-size: 0.875rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
}
</style>
