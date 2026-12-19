<script setup lang="ts">
/**
 * The title of a repo page shown on a note sheet (Inbox, Drafts, Todo…): the
 * same eyebrow + serif title as the pages outside a repo, at sheet scale.
 */
defineProps<{ eyebrow: string; title: string }>()
</script>

<template>
  <header class="sheet-title">
    <p class="eyebrow">{{ eyebrow }}</p>
    <h2 class="page-title">{{ title }}</h2>
    <slot />
  </header>
</template>

<style scoped lang="scss">
.sheet-title {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0 0 1.5rem;

  .page-title {
    font-size: clamp(1.75rem, 3vw, 2.25rem);
  }

  :slotted(p) {
    margin: 0;
    color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
  }
}
</style>
