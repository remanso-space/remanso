<script lang="ts" setup>
import { ref } from "vue"
import { resetOAuthClient, useAtprotoLogin } from "vue-atproto-login"

import { CLIENT_ID } from "@/modules/atproto/clientId"

withDefaults(defineProps<{ message: string; action?: string }>(), {
  action: "Sign in again"
})

const { handle, signIn } = useAtprotoLogin()
const pending = ref(false)

const signInAgain = async () => {
  if (!handle.value) return
  pending.value = true
  try {
    // The client keeps the metadata it loaded at boot: reload it so the request carries the space scope.
    await fetch(CLIENT_ID, { cache: "reload" }).catch(() => undefined)
    resetOAuthClient()
    await signIn(handle.value)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="space-sign-in-notice" role="status">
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
      aria-hidden="true"
    >
      <path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" />
      <path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
    </svg>
    <p>{{ message }}</p>
    <button
      type="button"
      class="btn btn-sm"
      :disabled="pending"
      @click="signInAgain"
    >
      {{ action }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.space-sign-in-notice {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--link-accent);
  border-radius: var(--radius-box, 0.5rem);

  svg {
    color: var(--link-accent);
    flex-shrink: 0;
  }

  p {
    flex: 1;
    margin: 0;
    min-width: 12rem;
  }
}
</style>
