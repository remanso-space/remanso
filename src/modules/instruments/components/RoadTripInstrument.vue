<script setup lang="ts">
import { computed, ref } from "vue"

import { formatKm, isRoundTrip, kmSoFar, parseStops } from "../roadTrip"
import { consumeRows, type InstrumentProps } from "../sibling"
import InstrumentButton from "./controls/InstrumentButton.vue"
import ResetIcon from "./controls/ResetIcon.vue"
import RoadTripMap from "./RoadTripMap.vue"

const props = defineProps<InstrumentProps>()

const stops = parseStops(consumeRows(props.sibling))
const last = stops.length - 1

const reached = ref(0)
const stop = computed(() => stops[reached.value])
const over = computed(() => reached.value === last && last > 0)
const km = computed(() => formatKm(kmSoFar(stops, reached.value)))
const legs = computed(() => `${last} ${last === 1 ? "leg" : "legs"}`)

const next = () => {
  if (reached.value < last) reached.value++
}
const previous = () => {
  if (reached.value > 0) reached.value--
}
const restart = () => {
  reached.value = 0
}
</script>

<template>
  <div
    class="instrument mx-auto my-4 w-full max-w-md rounded-box border border-base-300 bg-base-100 p-3"
  >
    <div class="flex items-center justify-between">
      <span class="trip-progress text-sm text-base-content/60 tabular-nums">
        Stop {{ reached + 1 }} / {{ stops.length }}
      </span>
      <div class="flex gap-1">
        <InstrumentButton
          label="Previous stop"
          :disabled="reached === 0"
          @click="previous"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M15 6l-6 6l6 6" />
          </svg>
        </InstrumentButton>
        <InstrumentButton
          label="Next stop"
          :disabled="reached === last"
          @click="next"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M9 6l6 6l-6 6" />
          </svg>
        </InstrumentButton>
        <InstrumentButton
          label="Restart"
          :disabled="reached === 0"
          @click="restart"
        >
          <ResetIcon />
        </InstrumentButton>
      </div>
    </div>

    <div
      class="mt-2 h-64 overflow-hidden rounded-box border border-base-300 bg-base-200"
    >
      <RoadTripMap :stops="stops" :reached="reached" />
    </div>

    <div class="trip-stop mt-3" aria-live="polite">
      <div class="text-sm">
        <span v-if="stop.when" class="trip-when text-base-content/60">
          {{ stop.when }} ·
        </span>
        <span class="trip-place font-semibold">{{ stop.place }}</span>
      </div>
      <p v-if="stop.story" class="trip-story mt-1 text-sm">{{ stop.story }}</p>
      <p
        v-if="reached > 0 && !over"
        class="trip-km mt-1 text-xs text-base-content/60 tabular-nums"
      >
        {{ km }} so far, as the crow flies
      </p>
    </div>

    <p v-if="over" class="trip-end mt-3 text-sm">
      <template v-if="isRoundTrip(stops)">
        Round trip: {{ legs }},
        <span class="font-semibold tabular-nums">{{ km }}</span>
        as the crow flies, back in {{ stops[0].place }}.
      </template>
      <template v-else>
        {{ legs }},
        <span class="font-semibold tabular-nums">{{ km }}</span>
        as the crow flies, from {{ stops[0].place }} to {{ stop.place }}.
      </template>
    </p>
  </div>
</template>
