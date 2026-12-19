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
      /** Only on the first note of a day: the next ones share it. */
      day?: { number: string; weekday: string; datetime: string }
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
  let previousDay: string | undefined
  for (const note of props.notes) {
    const date = noteDate(note)
    const key = monthKey(date)
    const datetime = key ? date.toISOString().slice(0, 10) : undefined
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
      day:
        datetime && datetime !== previousDay
          ? {
              number: String(date.getUTCDate()).padStart(2, "0"),
              weekday: date.toLocaleDateString(undefined, {
                weekday: "short",
                timeZone: "UTC"
              }),
              datetime
            }
          : undefined
    })
    previousDay = datetime
  }
  return result
})
</script>

<template>
  <ul
    class="list rounded-box bg-base-100 shadow-sm"
    :class="{ grouped: groupByMonth }"
    v-infinite-scroll="[onLoadMore, { canLoadMore: () => canLoadMore }]"
  >
    <template v-for="row in rows" :key="row.key">
      <li v-if="row.kind === 'month'" class="month-heading">
        <h2>{{ row.label }}</h2>
      </li>
      <li v-else class="list-row">
        <span v-if="groupByMonth" class="day">
          <time v-if="row.day" :datetime="row.day.datetime">
            <span class="day-number">{{ row.day.number }}</span>
            <span class="day-weekday">{{ row.day.weekday }}</span>
          </time>
        </span>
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
          <div v-if="$slots.meta" class="alias text-sm">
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

/* A date stamp in the left gutter: the day over its weekday, so it reads as a
   date and not as a count. Repeated days leave the gutter empty. */
.day {
  flex: none;
  width: 2.25rem;
  color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
  text-align: center;

  time {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
}

.day-number {
  font-size: 1.2rem;
  line-height: 1.5rem;
  font-variant-numeric: tabular-nums lining-nums;
}

.day-weekday {
  font-size: 0.75rem;
  line-height: 1;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

/* Each month stays pinned while its notes scroll by; the next one slides over
   it. Opaque so the titles beneath don't show through. */
.month-heading {
  list-style: none;
  position: sticky;
  /* Below the hw top bar, which is sticky in the same scroller. */
  top: var(--hw-topnav-height, 0);
  z-index: 1;
  padding: 1.5rem 1rem 0.5rem;
  background: var(--color-base-100);
  border-bottom: 1px solid
    color-mix(in oklab, var(--color-base-content) 8%, transparent);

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
