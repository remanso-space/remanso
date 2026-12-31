<script lang="ts" setup>
import { computed, ref, watch } from "vue"

import FlipCard from "@/modules/card/components/FlipCard.vue"
import { Repetition } from "@/modules/card/hooks/useSpacedRepetitionCards"
import { MAX_LEVEL } from "@/modules/card/models/RepetitionCard"

const props = defineProps<{ cards: Repetition[] }>()
const emits = defineEmits<{
  success: [id: string]
  fail: [id: string]
  needsReview: [id: string]
}>()

const queue = ref<Repetition[]>([])
const tally = ref({ remembered: 0, missed: 0, flagged: 0 })
const currentIndex = ref(0)

// Highest level first: those cards have waited the longest, so they get the
// attention while it is still fresh.
watch(
  () => props.cards,
  (cards) => {
    queue.value = [...cards].sort(
      (a, b) => b.repetition.level - a.repetition.level
    )
    currentIndex.value = 0
    tally.value = { remembered: 0, missed: 0, flagged: 0 }
  },
  { immediate: true }
)

const current = computed(() => queue.value.at(currentIndex.value))
const remaining = computed(() => queue.value.length - currentIndex.value)

const summary = computed(() =>
  [
    [tally.value.remembered, "remembered"],
    [tally.value.missed, "missed"],
    [tally.value.flagged, "flagged for review"]
  ]
    .filter(([count]) => count)
    .map(([count, label]) => `${count} ${label}`)
    .join(" · ")
)

const currentId = computed(() => current.value?.repetition._id ?? "")

const success = () => {
  if (!current.value) return
  emits("success", currentId.value)
  tally.value.remembered++
  currentIndex.value++
}

const fail = () => {
  const failed = current.value
  if (!failed) return
  emits("fail", currentId.value)
  tally.value.missed++
  // Back of the queue: a missed card is worth a second pass today.
  queue.value.push(failed)
  currentIndex.value++
}

const needsReview = () => {
  if (!current.value) return
  emits("needsReview", currentId.value)
  tally.value.flagged++
  currentIndex.value++
}
</script>

<template>
  <div class="flip-card-list">
    <template v-if="current">
      <header class="flip-card-header not-prose">
        <span class="level">
          <span class="pips" aria-hidden="true">
            <span
              v-for="pip in MAX_LEVEL"
              :key="pip"
              class="pip"
              :class="{ filled: pip <= current.repetition.level }"
            ></span>
          </span>
          Level {{ current.repetition.level }}
        </span>
        <span aria-live="polite">{{ remaining }} left</span>
      </header>

      <div class="deck" :data-depth="Math.min(remaining - 1, 2)">
        <flip-card
          :key="`${currentId}-${currentIndex}`"
          class="deck-top"
          :card="current.card"
          @success="success"
          @fail="fail"
          @needs-review="needsReview"
        />
      </div>
    </template>
    <div v-else class="done not-prose" role="status">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
        <path d="M9 12l2 2l4 -4" />
      </svg>
      <p>No more cards to check!</p>
      <p v-if="summary" class="summary">{{ summary }}</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.flip-card-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  .flip-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.85rem;
    color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
    font-variant-numeric: tabular-nums;
  }

  .level {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .pips {
    display: inline-flex;
    gap: 3px;
  }

  .pip {
    width: 0.375rem;
    height: 0.375rem;
    border-radius: 50%;
    border: 1px solid currentColor;

    &.filled {
      background-color: var(--link-accent);
      border-color: var(--link-accent);
    }
  }

  // The cards still waiting show as edges under the one in hand.
  .deck {
    position: relative;
    isolation: isolate;

    &::before,
    &::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      border: 1px solid var(--color-base-300);
      border-radius: 0.75rem;
      background-color: var(--color-base-200);
      opacity: 0;
      transform-origin: 50% 100%;
    }

    &::before {
      transform: translateY(6px) scale(0.97);
    }

    &::after {
      transform: translateY(12px) scale(0.94);
    }

    &[data-depth="1"]::before,
    &[data-depth="2"]::before {
      opacity: 0.6;
    }

    &[data-depth="2"]::after {
      opacity: 0.3;
    }
  }

  // The next card rises from the deck. No leave: the answer is already
  // saved, nothing should hold the reader back.
  .deck-top {
    animation: card-rise var(--dur-base) var(--ease-out) backwards;
  }

  .done {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 3rem 1rem;
    color: var(--link-accent);
    animation: card-rise var(--dur-slow) var(--ease-out) backwards;

    p {
      margin: 0;
      color: var(--color-base-content);
      font-size: 1.15rem;
    }

    .summary {
      font-size: 0.9rem;
      color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
      font-variant-numeric: tabular-nums;
    }
  }
}

@keyframes card-rise {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  @keyframes card-rise {
    from {
      opacity: 0;
    }
  }
}
</style>
