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
    <div class="excerpt">
      <div class="field">
        <label class="label" :for="`${id}-passage`">Passage</label>
        <textarea
          :id="`${id}-passage`"
          ref="quoteField"
          v-model="quote"
          name="passage"
          class="passage"
          rows="4"
          placeholder="Copied from Google Lens, or typed"
        ></textarea>
      </div>

      <div class="source" role="group" aria-label="Where the quote goes">
        <slot name="target"></slot>

        <div class="where">
          <div v-if="placement.chapters.length" class="field chapter">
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
          <div class="field page">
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
      </div>
    </div>

    <div class="field">
      <label class="label" :for="`${id}-thought`">Your thought</label>
      <textarea
        :id="`${id}-thought`"
        ref="thoughtField"
        v-model="thought"
        name="thought"
        class="thought"
        rows="3"
        placeholder="What it makes you think of"
      ></textarea>
    </div>

    <div class="actions">
      <button
        v-if="cancellable"
        type="button"
        class="btn btn-ghost"
        @click="emit('cancel')"
      >
        Cancel
      </button>
      <button type="submit" class="btn btn-primary add" :disabled="!canAdd">
        <span v-if="busy" class="loading loading-spinner loading-sm"></span>
        Add
      </button>
    </div>
  </form>
</template>

<style scoped lang="scss">
/*
  The form reads like the entry it writes: the passage as a pull-quote, its
  source hanging off the same rule, then the reader's own thought below.
*/
.quote-form {
  --quote-rule: 3px;
  --quote-inset: 1rem;
  --quote-ink-soft: color-mix(
    in oklab,
    var(--color-base-content) 75%,
    transparent
  );
  --quote-surface: color-mix(
    in oklab,
    var(--color-base-content) 3%,
    transparent
  );
  --quote-surface-active: color-mix(
    in oklab,
    var(--color-base-content) 7%,
    transparent
  );

  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* DaisyUI's 60% label ink measures 3.9:1 on the light paper; 75% is 6.2:1. */
.quote-form :deep(.label) {
  color: var(--quote-ink-soft);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
}

.excerpt {
  display: flex;
  flex-direction: column;
}

.passage,
.thought {
  width: 100%;
  field-sizing: content;
  padding: 0.5rem 0.75rem;
  border: 0;
  border-radius: var(--radius-field);
  background-color: var(--quote-surface);
  color: inherit;
  line-height: 1.5;
  resize: none;
  transition: background-color var(--dur-fast) var(--ease-out);

  &::placeholder {
    color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
  }

  &:focus {
    background-color: var(--quote-surface-active);
  }

  &:focus-visible {
    outline: 2px solid var(--link-accent);
    outline-offset: 2px;
  }
}

.passage {
  min-block-size: 4lh;
  max-block-size: 55dvh;
  padding-inline-start: var(--quote-inset);
  border-inline-start: var(--quote-rule) solid var(--link-accent);
  border-start-start-radius: 0;
  border-end-start-radius: 0;
  font-size: 1.25rem;
  font-style: italic;
}

/* A hairline continues the passage's rule: the source belongs to the quote. */
.source {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-inline-start: calc((var(--quote-rule) - 1px) / 2);
  padding-block: 1rem 0.25rem;
  padding-inline-start: calc(
    var(--quote-inset) + (var(--quote-rule) - 1px) / 2
  );
  border-inline-start: 1px solid
    color-mix(in oklab, var(--color-base-content) 25%, transparent);
}

.thought {
  min-block-size: 3lh;
  max-block-size: 40dvh;
  font-size: 1rem;
}

.where {
  display: flex;
  gap: 0.75rem;

  .chapter {
    flex: 1;
  }

  .page {
    flex: 0 0 5.5rem;
  }
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.add {
  min-width: 7rem;
}

.input,
.select {
  font-size: 1rem;
}

@media (pointer: coarse) {
  .btn,
  .input,
  .select {
    min-height: 2.75rem;
  }
}

@media (max-width: 40rem) {
  .add {
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .passage,
  .thought {
    transition: none;
  }
}
</style>
