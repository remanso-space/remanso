<script lang="ts" setup>
import { defineAsyncComponent, ref } from "vue"

import SheetTitle from "@/components/SheetTitle.vue"
import { useNotes } from "@/modules/note/hooks/useNotes"

const devMode = ref(import.meta.env.DEV)
const FluxNote = defineAsyncComponent(() => import("@/components/FluxNote.vue"))

defineProps<{ user: string; repo: string }>()

const { notes } = useNotes()
</script>

<template>
  <div class="historic-notes">
    <flux-note
      key="historic-notes"
      :user="user"
      :repo="repo"
      :with-content="false"
    >
      <sheet-title :eyebrow="`${user}/${repo}`" title="History">
        <p>{{ notes.length }} notes</p>
      </sheet-title>

      <ul>
        <li v-for="note in notes" :key="note.sha ?? ''">
          {{ note.path }}
          <pre v-if="devMode">{{ note.sha }} | {{ note.size }}B</pre>
        </li>
      </ul>
    </flux-note>
  </div>
</template>

<style scoped lang="scss">
.historic-notes {
  display: flex;
  flex: 1;
}
</style>
