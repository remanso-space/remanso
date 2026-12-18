<script setup lang="ts">
import { computed, ref, watch } from "vue"

import { AuthorProfile } from "@/modules/atproto/getAuthorProfile"
import { toShortDid } from "@/modules/atproto/shortDid"

const props = defineProps<{
  did: string
  handle?: string
  profile?: AuthorProfile
  date?: string
}>()

const name = computed(() => props.profile?.displayName || props.handle)
const initial = computed(() => (name.value?.[0] ?? "?").toUpperCase())

const avatarFailed = ref(false)
watch(
  () => props.profile?.avatar,
  () => (avatarFailed.value = false)
)

const published = computed(() => {
  if (!props.date) return undefined
  const date = new Date(props.date)
  if (Number.isNaN(date.getTime())) return undefined
  return {
    datetime: date.toISOString().slice(0, 10),
    // Publication dates are midnight UTC: read in UTC, or they shift a day west.
    label: date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    })
  }
})
</script>

<template>
  <span class="note-byline">
    <router-link
      v-if="name"
      :to="{
        name: 'PublicNoteListByDidView',
        params: { shortDid: handle || toShortDid(did) }
      }"
      class="author"
      :title="handle ? `@${handle}` : undefined"
    >
      <img
        v-if="profile?.avatar && !avatarFailed"
        :src="profile.avatar"
        alt=""
        width="20"
        height="20"
        loading="lazy"
        class="avatar"
        @error="avatarFailed = true"
      />
      <span v-else class="avatar avatar-initial" aria-hidden="true">
        {{ initial }}
      </span>
      <span class="name">{{ name }}</span>
    </router-link>
    <span v-else class="skeleton h-4 w-24"></span>
    <time v-if="published" :datetime="published.datetime" class="date">
      {{ published.label }}
    </time>
  </span>
</template>

<style scoped lang="scss">
.note-byline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 0.75rem;
  row-gap: 0.25rem;
  min-width: 0;
}

.author {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
  min-height: 1.5rem;
  color: inherit;
  text-decoration: none;

  &:hover .name {
    text-decoration: underline;
  }
}

.name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avatar {
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  object-fit: cover;
}

.avatar-initial {
  display: grid;
  place-items: center;
  background: var(--color-base-300);
  font-size: 0.6875rem;
  line-height: 1;
}

.date {
  color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
}
</style>
