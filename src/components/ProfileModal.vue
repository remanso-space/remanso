<script setup lang="ts">
import { computed, ref } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"

import SignInAtproto from "@/components/SignInAtproto.vue"
import SignInGithub from "@/components/SignInGithub.vue"
import { useGitHubLogin } from "@/hooks/useGitHubLogin.hook"
import { toShortDid } from "@/modules/atproto/shortDid"

import FeedTitlesDialog from "./FeedTitlesDialog.vue"

const { accessToken } = useGitHubLogin()
const isGitHubLoggedIn = computed(() => !!accessToken.value)

const { did, handle, displayName } = useAtprotoLogin()
const pubLink = computed(() =>
  did.value
    ? {
        name: "PublicNoteListByDidView",
        params: { shortDid: handle.value || toShortDid(did.value) }
      }
    : null
)
const editingTitles = ref(false)
</script>

<template>
  <dialog id="profile_modal" class="modal profile-modal">
    <div class="modal-box profile-modal-box">
      <div class="profile-modal-head">
        <h3>Profile</h3>
        <form method="dialog">
          <button class="profile-modal-x" aria-label="close">×</button>
        </form>
      </div>
      <div class="profile-modal-section">
        <div class="profile-modal-label">Bluesky / ATProto</div>
        <sign-in-atproto :with-sign-out="true" />
        <div v-if="pubLink" class="profile-modal-pub">
          <router-link :to="pubLink" class="profile-modal-link">
            <!-- Tabler: notebook -->
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path stroke="none" d="M0 0h24v24H0z" fill="none" />
              <path
                d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-11a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1m3 0v18"
              />
              <path d="M13 8l2 0" />
              <path d="M13 12l2 0" />
            </svg>
            Your public notes
          </router-link>
          <button
            type="button"
            class="profile-modal-link profile-modal-edit-titles"
            @click="editingTitles = true"
          >
            <!-- Tabler: pencil -->
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path stroke="none" d="M0 0h24v24H0z" fill="none" />
              <path
                d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"
              />
              <path d="M13.5 6.5l4 4" />
            </svg>
            Edit feed titles
          </button>
        </div>
      </div>
      <hr class="profile-modal-rule" />
      <div class="profile-modal-section">
        <div class="profile-modal-label">GitHub</div>
        <sign-in-github />
        <router-link
          v-if="isGitHubLoggedIn"
          :to="{ name: 'RepoList' }"
          class="profile-modal-link"
          >Manage your repos</router-link
        >
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button></button>
    </form>
  </dialog>
  <FeedTitlesDialog
    v-if="did"
    v-model:open="editingTitles"
    :did="did"
    :name="displayName || handle || 'You'"
    :handle="handle ?? undefined"
  />
</template>

<style scoped lang="scss">
.profile-modal {
  --pm-rule: color-mix(
    in oklch,
    var(--color-base-content) 12%,
    var(--color-base-200)
  );
  --pm-ink: var(--color-base-content);
  --pm-ink-soft: color-mix(
    in oklch,
    var(--color-base-content) 65%,
    var(--color-base-200)
  );
  --pm-ink-faint: color-mix(
    in oklch,
    var(--color-base-content) 38%,
    var(--color-base-200)
  );
  --pm-accent: #e36598;
  --pm-accent-wash: color-mix(in oklch, #e36598 12%, var(--color-base-200));
  --pm-accent-deep: color-mix(in oklch, #e36598 75%, var(--color-base-content));
}

.profile-modal-box {
  background: var(--color-base-200);
  border: 1px solid var(--pm-rule);
  border-radius: 6px;
  padding: 1.5rem;
  box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.3);
  color: var(--pm-ink);
}

.profile-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;

  h3 {
    font-size: 1.3rem;
    margin: 0;
    font-weight: 600;
  }
}

.profile-modal-x {
  border: 0;
  background: transparent;
  font-size: 1.5rem;
  cursor: pointer;
  color: var(--pm-ink-soft);
  line-height: 1;
  padding: 0.25rem 0.5rem;

  &:hover {
    color: var(--pm-accent-deep);
  }
}

.profile-modal-section {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 0.5rem;
}

.profile-modal-label {
  display: block;
  width: 100%;
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  color: var(--pm-ink-faint);
  margin-bottom: 0.25rem;
  text-transform: uppercase;
}

.profile-modal-rule {
  border: 0;
  border-top: 1px solid var(--pm-rule);
  margin: 1.25rem 0;
}

.profile-modal-pub {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  width: 100%;
}

.profile-modal-link {
  font-size: 16px;
  padding: 0.55rem 1rem;
  border-radius: 2px;
  border: 1px solid var(--pm-rule);
  background: transparent;
  color: var(--pm-ink-soft);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;

  &:hover {
    background: var(--pm-accent-wash);
    border-color: var(--pm-accent);
    color: var(--pm-accent-deep);
  }
}
</style>
