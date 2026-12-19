<script setup lang="ts">
import HwTopNav from "@/components/HwTopNav.vue"
import ProfileModal from "@/components/ProfileModal.vue"

/**
 * The shell of every page outside a repo: the hw paper, the top bar, then a
 * centred column opening on the shared eyebrow + title header. A page with a
 * header of its own (an author's masthead) leaves `title` out.
 */
withDefaults(
  defineProps<{
    eyebrow?: string
    title?: string
    width?: "text" | "list"
  }>(),
  { eyebrow: "", title: "", width: "list" }
)
</script>

<template>
  <div class="hw-page hw-shell">
    <HwTopNav>
      <slot name="nav" />
    </HwTopNav>
    <main class="hw-shell-main" :class="`is-${width}`">
      <header v-if="title" class="hw-shell-header">
        <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
        <h1 class="page-title">{{ title }}</h1>
        <slot name="lede" />
      </header>
      <slot />
    </main>
    <ProfileModal />
  </div>
</template>

<style scoped lang="scss">
.hw-shell {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
}

.hw-shell-main {
  --column: 42rem;

  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: min(100%, calc(var(--column) + 2 * var(--gutter)));
  margin-inline: auto;
  padding: clamp(2rem, 6vw, 3rem) var(--gutter) 4rem;

  --gutter: clamp(1.25rem, 4vw, 2rem);

  &.is-text {
    --column: 40rem;
  }
}

.hw-shell-header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hw-shell-header :slotted(p) {
  margin: 0;
  color: var(--hw-ink-soft);
}
</style>
