<script setup lang="ts">
import { computed } from "vue"

import ThemeSwap from "@/components/ThemeSwap.vue"
import { DEFAULT_FONT, DEFAULT_FONT_SIZE } from "@/constants/font"

import { useUserRepoStore } from "../modules/repo/store/userRepo.store"

const store = useUserRepoStore()

const DEFAULT_FONT_FAMILIES = [
  "EB Garamond",
  "Inter",
  "Lato",
  "Libertinus Serif",
  "Lora",
  "Merriweather",
  "Playfair Display",
  "Roboto",
  "Source Serif 4"
]

const fontFamilies = computed(
  () => store.userSettings?.fontFamilies ?? DEFAULT_FONT_FAMILIES
)
const sortedFontFamilies = computed(() => {
  const base = fontFamilies.value
  const extras = [headingFont.value, bodyFont.value].filter(
    (f) => !base.includes(f)
  )
  return [...new Set([...base, ...extras])].sort((a, b) => a.localeCompare(b))
})

const bodyFont = computed({
  get: () => store.userSettings?.chosenBodyFont || DEFAULT_FONT,
  set: (value) => store.setBodyFont(value)
})
const headingFont = computed({
  get: () => store.userSettings?.chosenHeadingFont || bodyFont.value,
  set: (value) => store.setHeadingFont(value)
})
const fontSize = computed({
  get: () => store.userSettings?.chosenFontSize || DEFAULT_FONT_SIZE,
  set: (value) => store.setFontSize(value)
})
const fontSizes = computed(() => {
  const base = Array.from({ length: 7 }, (_, i) => `${9 + i * 2}pt`)
  if (base.includes(fontSize.value)) return base
  return [...base, fontSize.value].sort((a, b) => parseFloat(a) - parseFloat(b))
})
</script>

<template>
  <div class="font-change">
    <div class="font-row">
      <label for="heading-font" class="font-label">h</label>
      <select id="heading-font" class="select" v-model="headingFont">
        <option v-for="font in sortedFontFamilies" :key="font" :value="font">
          {{ font }}
        </option>
      </select>
    </div>

    <div class="swap-row">
      <button
        type="button"
        class="btn btn-ghost btn-sm btn-circle"
        aria-label="Swap heading and paragraph fonts"
        @click="store.swapFonts()"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M10 7v14l-4 -4" />
          <path d="M14 17v-14l4 4" />
        </svg>
      </button>
    </div>

    <div class="font-row">
      <label for="body-font" class="font-label">p</label>
      <select id="body-font" class="select" v-model="bodyFont">
        <option v-for="font in sortedFontFamilies" :key="font" :value="font">
          {{ font }}
        </option>
      </select>
    </div>

    <div class="font-row">
      <theme-swap />

      <label for="font-size" class="font-label">s</label>
      <select id="font-size" class="select" v-model="fontSize">
        <option v-for="size in fontSizes" :key="size" :value="size">
          {{ size }}
        </option>
      </select>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.font-change {
  select {
    flex: 1;
    display: flex;
  }

  .font-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
    margin: 1rem;
  }

  .swap-row {
    display: flex;
    justify-content: center;
    margin: 0 1rem;
  }
}

.font-label {
  font-weight: bold;
  font-size: 0.75rem;
  opacity: 0.6;
}
</style>
