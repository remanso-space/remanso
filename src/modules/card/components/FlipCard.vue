<script lang="ts" setup>
import { useEventListener } from "@vueuse/core"
import { nextTick, ref, useTemplateRef } from "vue"

import { Card } from "../models/Card"

defineProps<{ card: Card }>()
const emit = defineEmits<{ success: []; fail: []; needsReview: [] }>()

const flipped = ref(false)
const back = useTemplateRef<HTMLElement>("back")
const reveal = useTemplateRef<HTMLButtonElement>("reveal")

const flip = async () => {
  flipped.value = !flipped.value
  await nextTick()
  // The face that turns away becomes inert: move focus to the one shown.
  if (flipped.value) back.value?.focus({ preventScroll: true })
  else reveal.value?.focus({ preventScroll: true })
}

const success = () => emit("success")
const fail = () => emit("fail")
const needsReview = () => emit("needsReview")

// `code` names the physical key: the number row answers on AZERTY (& é ")
// as on QWERTY, with or without Shift, and the numpad works too. `key` covers
// a layout whose digits sit elsewhere.
const answerKeys: [() => void, string[]][] = [
  [fail, ["Digit1", "Numpad1", "1"]],
  [success, ["Digit2", "Numpad2", "2"]],
  [needsReview, ["Digit3", "Numpad3", "3"]]
]

const answerFor = (event: KeyboardEvent) =>
  answerKeys.find(([, keys]) =>
    keys.some((key) => key === event.code || key === event.key)
  )?.[0]

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))

const isControl = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest("button, a, summary")

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.repeat) return
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (isTyping(event.target)) return

  if (event.code === "Space" || event.code === "Enter") {
    // A focused button already answers to Space and Enter.
    if (isControl(event.target)) return
    event.preventDefault()
    flip()
    return
  }

  const answer = flipped.value ? answerFor(event) : undefined
  if (answer) {
    event.preventDefault()
    answer()
  }
})
</script>

<template>
  <div class="flip-card" :class="{ flipped }" @click="flip">
    <div class="flip-card-inner">
      <section
        class="flip-card-face flip-card-front"
        :inert="flipped"
        aria-label="Question"
      >
        <div class="face-body" v-html="card.front"></div>
        <footer class="face-footer not-prose">
          <button
            ref="reveal"
            type="button"
            class="reveal"
            aria-keyshortcuts="Space"
            @click.stop="flip"
          >
            Show answer <kbd aria-hidden="true">Space</kbd>
          </button>
        </footer>
      </section>

      <section
        ref="back"
        class="flip-card-face flip-card-back"
        :inert="!flipped"
        tabindex="-1"
        aria-label="Answer"
      >
        <div class="face-body back" v-html="card.back"></div>
        <div
          v-if="card.references"
          class="references"
          v-html="card.references"
        ></div>
        <footer class="actions not-prose" @click.stop>
          <p>Did you remember this?</p>
          <div class="buttons">
            <button
              type="button"
              class="btn btn-warning"
              aria-keyshortcuts="1"
              @click="fail"
            >
              failed <kbd aria-hidden="true">1</kbd>
            </button>
            <button
              type="button"
              class="btn btn-success"
              aria-keyshortcuts="2"
              @click="success"
            >
              got it <kbd aria-hidden="true">2</kbd>
            </button>
            <button
              type="button"
              class="btn btn-ghost"
              aria-keyshortcuts="3"
              @click="needsReview"
            >
              <em>flag</em> <kbd aria-hidden="true">3</kbd>
            </button>
          </div>
        </footer>
      </section>
    </div>
  </div>
</template>

<style lang="scss">
.flip-card {
  display: flex;
  width: 100%;
  user-select: none;
  perspective: 1600px;
  cursor: pointer;

  // Both faces share one grid cell: the card keeps the height of the taller
  // face instead of collapsing.
  .flip-card-inner {
    flex: 1;
    display: grid;
    transform-style: preserve-3d;
    transition: transform var(--dur-slow) var(--ease-in-out);
  }

  &.flipped .flip-card-inner {
    transform: rotateY(180deg);
  }

  .flip-card-face {
    grid-area: 1 / 1;
    display: flex;
    flex-direction: column;
    min-height: clamp(18rem, 48svh, 28rem);
    padding: clamp(1.25rem, 4vw, 2rem);
    border: 1px solid var(--color-base-300);
    border-radius: 0.75rem;
    background-color: var(--color-base-200);
    color: var(--color-base-content);
    box-shadow: 0 1px 2px
      color-mix(in oklab, var(--color-base-content) 8%, transparent);
    backface-visibility: hidden;

    &:focus {
      outline: none;
    }
  }

  .flip-card-back {
    transform: rotateY(180deg);
  }

  // The front's leading heading names where the card comes from: a quiet
  // eyebrow at the top, so the question itself holds the centre.
  .flip-card-front .face-body {
    flex: 1;
    display: flex;
    flex-direction: column;

    > :first-child:is(h1, h2, h3) {
      margin: 0 0 auto;
      padding-bottom: 1.5rem;
      font-family: "Courier Prime", ui-monospace, monospace;
      font-size: 0.78rem;
      font-weight: 400;
      line-height: 1.5;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: color-mix(in oklab, var(--color-base-content) 65%, transparent);
    }

    > :last-child {
      margin-bottom: auto;
    }

    > p {
      font-size: clamp(1.2rem, 1rem + 1vw, 1.45rem);
      line-height: 1.45;
      text-wrap: pretty;
    }
  }

  .face-footer {
    display: flex;
    justify-content: center;
    padding-top: 1.5rem;
  }

  .reveal {
    min-height: 2.75rem;
    padding: 0 1rem;
    border-radius: 999px;
    color: var(--link-accent);
    font-weight: 600;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);

    &:focus-visible {
      outline: 2px solid var(--link-accent);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      &:hover {
        background-color: color-mix(
          in oklab,
          var(--link-accent) 12%,
          transparent
        );
      }
    }
  }

  .back > :first-child {
    margin-top: 0;
  }

  .references {
    margin-top: 1.5rem;
    padding-top: 1rem;
    border-top: 1px solid var(--color-base-300);
    font-size: 0.9em;

    :is(h1, h2, h3, h4) {
      margin: 0 0 0.5rem;
      font-family: "Courier Prime", ui-monospace, monospace;
      font-size: 0.78rem;
      font-weight: 400;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: color-mix(in oklab, var(--color-base-content) 65%, transparent);
    }

    ul {
      margin: 0;
    }
  }

  .actions {
    margin-top: auto;
    padding-top: 1.5rem;
    text-align: center;
    cursor: default;

    p {
      margin: 0 0 0.75rem;
      color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
    }

    .buttons {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.5rem;
    }

    .btn {
      min-height: 2.75rem;
      padding-inline: 0.5rem;
      transition:
        transform var(--dur-fast) var(--ease-out),
        background-color var(--dur-fast) var(--ease-out);

      &:active {
        transform: scale(0.97);
      }
    }
  }
}

// Shortcut hints only where there is a keyboard to press them.
.flip-card kbd {
  display: none;
  min-width: 1.4em;
  padding: 0 0.3em;
  border: 1px solid currentColor;
  border-radius: 0.25rem;
  font-family: "Courier Prime", ui-monospace, monospace;
  font-size: 0.7rem;
  font-style: normal;
  line-height: 1.5;
  opacity: 0.6;
}

@media (hover: hover) and (pointer: fine) {
  .flip-card kbd {
    display: inline-block;
  }
}

// No turn: the faces cross-fade in place, which still says the card changed.
@media (prefers-reduced-motion: reduce) {
  .flip-card {
    .flip-card-inner,
    &.flipped .flip-card-inner,
    .flip-card-back {
      transform: none;
    }

    .flip-card-face {
      transition: opacity var(--dur-fast) var(--ease-out);
    }

    .flip-card-back,
    &.flipped .flip-card-front {
      opacity: 0;
    }

    &.flipped .flip-card-back {
      opacity: 1;
    }
  }
}
</style>
