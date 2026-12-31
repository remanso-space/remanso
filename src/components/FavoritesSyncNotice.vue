<script lang="ts" setup>
import SpaceSignInNotice from "@/components/SpaceSignInNotice.vue"
import { useFavoriteRepos } from "@/modules/repo/hooks/useFavoriteRepos.hook"

const { needsSpaceSignIn } = useFavoriteRepos()
</script>

<template>
  <space-sign-in-notice
    v-if="needsSpaceSignIn"
    message="Sign in again to sync your favorite repos across your devices."
  />
</template>
