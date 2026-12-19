<script lang="ts" setup>
import { onMounted, useTemplateRef, watch } from "vue"

import QuoteForm from "@/components/QuoteForm.vue"
import type { QuoteAdd } from "@/utils/insertQuote"

withDefaults(
  defineProps<{
    content: string
    readClipboard?: () => Promise<string>
  }>(),
  {
    readClipboard: () => navigator.clipboard.readText()
  }
)

const emit = defineEmits<{
  add: [payload: QuoteAdd]
}>()

const open = defineModel<boolean>("open", { required: true })

const dialog = useTemplateRef<HTMLDialogElement>("dialog")

const syncDialog = (isOpen: boolean) => {
  const el = dialog.value
  if (!el) return
  if (isOpen && !el.open) el.showModal()
  else if (!isOpen && el.open) el.close()
}

watch(open, syncDialog)
// Lazy-loaded: the sheet can be asked open before it has mounted.
onMounted(() => syncDialog(open.value))

const add = (payload: QuoteAdd) => {
  emit("add", payload)
  open.value = false
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal modal-bottom sm:modal-middle"
    aria-labelledby="quote-sheet-heading"
    @close="open = false"
  >
    <div class="modal-box quote-sheet">
      <h2 id="quote-sheet-heading" class="heading">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="icon icon-tabler icon-tabler-quote"
          width="22"
          height="22"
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
            d="M10 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"
          />
          <path
            d="M19 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"
          />
        </svg>
        Quote
      </h2>
      <quote-form
        v-if="open"
        :content="content"
        :read-clipboard="readClipboard"
        cancellable
        @cancel="open = false"
        @add="add"
      />
    </div>
    <form method="dialog" class="modal-backdrop">
      <button type="submit">Close</button>
    </form>
  </dialog>
</template>

<style scoped lang="scss">
.heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.5rem;
  font-size: 1.25rem;

  svg {
    color: var(--link-accent);
  }
}
</style>
