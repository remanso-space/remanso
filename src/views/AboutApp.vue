<script lang="ts" setup>
import HwPage from "@/components/HwPage.vue"

const shipped = [
  "A header on each note for quick actions",
  "Notes you can read offline",
  "Links between notes resolved by their full path",
  "Draft and fleeting notes folders",
  "A tutorial for private and public notes",
  "Light and dark modes",
  "Your choice of font family"
]
</script>

<template>
  <hw-page eyebrow="Work in progress" title="About Remanso" width="text">
    <template #lede>
      <p>What Remanso already does, as it grows.</p>
    </template>
    <ul class="shipped">
      <li v-for="item in shipped" :key="item">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="icon icon-tabler icon-tabler-check"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M5 12l5 5l10 -10" />
        </svg>
        {{ item }}
      </li>
    </ul>
  </hw-page>
</template>

<style lang="scss" scoped>
.shipped {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--hw-rule);

  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin: 0;
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--hw-rule);
  }

  svg {
    flex: none;
    color: var(--color-success);
  }
}
</style>
