<script lang="ts" setup>
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  useTemplateRef,
  watch
} from "vue"

import { fichePlacement, formatQuoteBlock } from "@/utils/insertQuote"

const LENS_INTENT =
  "intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=com.google.ar.lens;end"

const props = withDefaults(
  defineProps<{
    content: string
    initialText?: string
    readClipboard?: () => Promise<string>
    userAgent?: string
  }>(),
  {
    initialText: "",
    readClipboard: () => navigator.clipboard.readText(),
    userAgent: () => navigator.userAgent
  }
)

const emit = defineEmits<{
  add: [payload: { block: string; chapterIndex: number | null }]
}>()

const open = defineModel<boolean>("open", { required: true })

const dialog = useTemplateRef<HTMLDialogElement>("dialog")
const quoteField = useTemplateRef<HTMLTextAreaElement>("quoteField")
const thoughtField = useTemplateRef<HTMLTextAreaElement>("thoughtField")

const quote = ref("")
const page = ref("")
const thought = ref("")
const chapterIndex = ref<number | null>(null)

const placement = computed(() => fichePlacement(props.content))
const shallowestLevel = computed(() =>
  Math.min(...placement.value.chapters.map((c) => c.level))
)
const chapterLabel = (title: string, level: number) =>
  `${" ".repeat(level - shallowestLevel.value)}${title}`

const isAndroid = computed(() => /android/i.test(props.userAgent))
const canAdd = computed(() => quote.value.trim() !== "")

const reset = () => {
  quote.value = props.initialText.trim()
  page.value = ""
  thought.value = ""
  chapterIndex.value = placement.value.defaultChapter
}

const syncDialog = async (isOpen: boolean) => {
  const el = dialog.value
  if (!el) return
  if (isOpen && !el.open) {
    reset()
    el.showModal()
    await nextTick()
    ;(quote.value ? thoughtField : quoteField).value?.focus()
  } else if (!isOpen && el.open) {
    el.close()
  }
}

watch(open, syncDialog)

const fillFromClipboard = async () => {
  if (!open.value || quote.value.trim()) return
  if (document.visibilityState !== "visible") return
  try {
    const text = (await props.readClipboard()).trim()
    if (text && !quote.value.trim()) quote.value = text
  } catch (error) {
    console.warn(error)
  }
}

onMounted(() => {
  document.addEventListener("visibilitychange", fillFromClipboard)
  // Lazy-loaded: the sheet can be asked open before it has mounted.
  void syncDialog(open.value)
})
onUnmounted(() =>
  document.removeEventListener("visibilitychange", fillFromClipboard)
)

const add = () => {
  if (!canAdd.value) return
  emit("add", {
    block: formatQuoteBlock({
      text: quote.value,
      page: page.value,
      thought: thought.value
    }),
    chapterIndex: chapterIndex.value
  })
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
    <form class="modal-box quote-sheet" @submit.prevent="add">
      <div class="heading-row">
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
        <a
          v-if="isAndroid"
          class="btn btn-sm btn-ghost lens"
          :href="LENS_INTENT"
          title="Open Google Lens, copy a passage, then come back"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="icon icon-tabler icon-tabler-scan"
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
            <path d="M4 7v-1a2 2 0 0 1 2 -2h2" />
            <path d="M4 17v1a2 2 0 0 0 2 2h2" />
            <path d="M16 4h2a2 2 0 0 1 2 2v1" />
            <path d="M16 20h2a2 2 0 0 0 2 -2v-1" />
            <path d="M5 12l14 0" />
          </svg>
          Scan with Lens
        </a>
      </div>

      <fieldset class="fieldset">
        <label class="label" for="quote-text">Passage</label>
        <textarea
          id="quote-text"
          ref="quoteField"
          v-model="quote"
          class="textarea w-full passage"
          rows="5"
          placeholder="Copy a passage from Google Lens, it lands here"
        ></textarea>

        <div class="where">
          <div v-if="placement.chapters.length" class="chapter">
            <label class="label" for="quote-chapter">Chapter</label>
            <select
              id="quote-chapter"
              v-model="chapterIndex"
              class="select w-full"
            >
              <option
                v-for="(chapter, i) in placement.chapters"
                :key="chapter.line"
                :value="i"
              >
                {{ chapterLabel(chapter.title, chapter.level) }}
              </option>
            </select>
          </div>
          <div class="page">
            <label class="label" for="quote-page">Page</label>
            <input
              id="quote-page"
              v-model="page"
              class="input w-full"
              inputmode="numeric"
              autocomplete="off"
            />
          </div>
        </div>

        <label class="label" for="quote-thought">Your thought</label>
        <textarea
          id="quote-thought"
          ref="thoughtField"
          v-model="thought"
          class="textarea w-full"
          rows="3"
          placeholder="What it makes you think of"
        ></textarea>
      </fieldset>

      <div class="modal-action">
        <button type="button" class="btn btn-ghost" @click="open = false">
          Cancel
        </button>
        <button type="submit" class="btn btn-primary" :disabled="!canAdd">
          Add
        </button>
      </div>
    </form>
    <form method="dialog" class="modal-backdrop">
      <button type="submit">Close</button>
    </form>
  </dialog>
</template>

<style scoped lang="scss">
.quote-sheet {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.25rem;

  svg {
    color: var(--link-accent);
  }
}

.lens svg {
  color: var(--link-accent);
}

// The passage is shown the way it will read in the note: a blockquote rule.
.passage {
  border-left: 3px solid var(--link-accent);
  font-style: italic;
}

.where {
  display: flex;
  gap: 0.75rem;

  .chapter {
    flex: 1;
    min-width: 0;
  }

  .page {
    flex: 0 0 5.5rem;
  }
}

.input,
.select,
.textarea {
  font-size: 1rem;
}

@media (pointer: coarse) {
  .btn,
  .input,
  .select {
    min-height: 2.75rem;
  }
}
</style>
