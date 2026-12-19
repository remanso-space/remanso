<script lang="ts" setup>
import HwPage from "@/components/HwPage.vue"
import SignInGithub from "@/components/SignInGithub.vue"
</script>

<template>
  <hw-page
    eyebrow="Page not found"
    title="You drifted off the river"
    width="text"
  >
    <template #lede>
      <p>
        This address leads nowhere. A link between notes only works from inside
        a note, not as a URL of its own.
      </p>
    </template>
    <div class="actions">
      <router-link class="hw-btn hw-btn-primary" :to="{ name: 'Home' }">
        Back to home
      </router-link>
      <sign-in-github />
    </div>
  </hw-page>
</template>

<style scoped lang="scss">
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}
</style>
