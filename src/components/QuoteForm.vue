<script lang="ts" setup>
import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  useId,
  useTemplateRef,
  watch
} from "vue"

import {
  fichePlacement,
  formatQuoteBlock,
  type QuoteAdd
} from "@/utils/insertQuote"

const props = withDefaults(
  defineProps<{
    content: string
    initialText?: string
    ignoredClipboardText?: string
    readClipboard?: () => Promise<string>
    busy?: boolean
    cancellable?: boolean
  }>(),
  {
    initialText: "",
    ignoredClipboardText: "",
    readClipboard: () => navigator.clipboard.readText(),
    busy: false,
    cancellable: false
  }
)

const emit = defineEmits<{
  add: [payload: QuoteAdd]
  cancel: []
}>()

const id = useId()
const quoteField = useTemplateRef<HTMLTextAreaElement>("quoteField")
const thoughtField = useTemplateRef<HTMLTextAreaElement>("thoughtField")

const placement = computed(() => fichePlacement(props.content))
const shallowestLevel = computed(() =>
  Math.min(...placement.value.chapters.map((c) => c.level))
)
const chapterLabel = (title: string, level: number) =>
  `${" ".repeat(level - shallowestLevel.value)}${title}`

const quote = ref(props.initialText.trim())
const page = ref("")
const thought = ref("")
const chapterIndex = ref(placement.value.defaultChapter)

watch(placement, ({ defaultChapter }) => {
  chapterIndex.value = defaultChapter
})

const canAdd = computed(() => quote.value.trim() !== "" && !props.busy)

const fillFromClipboard = async () => {
  if (quote.value.trim()) return
  try {
    const text = (await props.readClipboard()).trim()
    if (text && text !== props.ignoredClipboardText.trim() && !quote.value) {
      quote.value = text
    }
  } catch (error) {
    console.warn(error)
  }
}

const onVisibilityChange = () => {
  if (document.visibilityState === "visible") void fillFromClipboard()
}

onMounted(async () => {
  document.addEventListener("visibilitychange", onVisibilityChange)
  if (!quote.value) await fillFromClipboard()
  ;(quote.value ? thoughtField : quoteField).value?.focus()
})
onUnmounted(() =>
  document.removeEventListener("visibilitychange", onVisibilityChange)
)

const add = () => {
  if (!canAdd.value) return
  emit("add", {
    block: formatQuoteBlock({
      text: quote.value,
      page: page.value,
      thought: thought.value
    }),
    chapterIndex: chapterIndex.value,
    passage: quote.value.trim()
  })
}
</script>

<template>
  <form class="quote-form" @submit.prevent="add">
    <fieldset class="fieldset">
      <label class="label" :for="`${id}-passage`">Passage</label>
      <textarea
        :id="`${id}-passage`"
        ref="quoteField"
        v-model="quote"
        name="passage"
        class="textarea w-full passage"
        rows="5"
        placeholder="Copied from Google Lens, or typed"
      ></textarea>

      <slot name="target"></slot>

      <div class="where">
        <div v-if="placement.chapters.length" class="chapter">
          <label class="label" :for="`${id}-chapter`">Chapter</label>
          <select
            :id="`${id}-chapter`"
            v-model="chapterIndex"
            name="chapter"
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
          <label class="label" :for="`${id}-page`">Page</label>
          <input
            :id="`${id}-page`"
            v-model="page"
            name="page"
            class="input w-full"
            inputmode="numeric"
            autocomplete="off"
          />
        </div>
      </div>

      <label class="label" :for="`${id}-thought`">Your thought</label>
      <textarea
        :id="`${id}-thought`"
        ref="thoughtField"
        v-model="thought"
        name="thought"
        class="textarea w-full"
        rows="3"
        placeholder="What it makes you think of"
      ></textarea>
    </fieldset>

    <div class="actions">
      <button
        v-if="cancellable"
        type="button"
        class="btn btn-ghost"
        @click="emit('cancel')"
      >
        Cancel
      </button>
      <button type="submit" class="btn btn-primary" :disabled="!canAdd">
        <span v-if="busy" class="loading loading-spinner loading-sm"></span>
        Add
      </button>
    </div>
  </form>
</template>

<style scoped lang="scss">
.quote-form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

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

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.5rem;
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
