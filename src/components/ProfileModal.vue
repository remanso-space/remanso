<script setup lang="ts">
import { computed, ref } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"

import SignInAtproto from "@/components/SignInAtproto.vue"
import SignInGithub from "@/components/SignInGithub.vue"
import { useGitHubLogin } from "@/hooks/useGitHubLogin.hook"
import { toShortDid } from "@/modules/atproto/shortDid"

import FeedTitlesDialog from "./FeedTitlesDialog.vue"

const { accessToken, username } = useGitHubLogin()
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
  <dialog
    id="profile_modal"
    class="modal profile-modal"
    aria-labelledby="profile-modal-title"
  >
    <div class="modal-box profile-modal-box not-prose">
      <header class="profile-modal-head">
        <h3 id="profile-modal-title">Profile</h3>
        <form method="dialog">
          <button class="profile-modal-x" aria-label="Close">
            <!-- Tabler: x -->
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path stroke="none" d="M0 0h24v24H0z" fill="none" />
              <path d="M18 6l-12 12" />
              <path d="M6 6l12 12" />
            </svg>
          </button>
        </form>
      </header>

      <section
        class="profile-modal-account"
        aria-labelledby="profile-modal-atproto"
      >
        <div class="profile-modal-account-head">
          <h4 id="profile-modal-atproto" class="profile-modal-label">
            Atmosphere
          </h4>
          <span class="profile-modal-status" :class="{ 'is-on': !!did }">
            {{ did ? "Connected" : "Not connected" }}
          </span>
        </div>
        <p v-if="!did" class="profile-modal-hint">
          Publish notes under your internet handle. Your Bluesky account
          works here.
        </p>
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
      </section>

      <section
        class="profile-modal-account"
        aria-labelledby="profile-modal-github"
      >
        <div class="profile-modal-account-head">
          <h4 id="profile-modal-github" class="profile-modal-label">GitHub</h4>
          <span
            class="profile-modal-status"
            :class="{ 'is-on': isGitHubLoggedIn }"
          >
            {{ isGitHubLoggedIn ? "Connected" : "Not connected" }}
          </span>
        </div>
        <template v-if="isGitHubLoggedIn">
          <div v-if="username" class="profile-modal-identity">
            <!-- Tabler: brand-github -->
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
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
                d="M9 19c-4.3 1.4 -4.3 -2.5 -6 -3m12 5v-3.5c0 -1 .1 -1.4 -.5 -2c2.8 -.3 5.5 -1.4 5.5 -6a4.6 4.6 0 0 0 -1.3 -3.2a4.2 4.2 0 0 0 -.1 -3.2s-1.1 -.3 -3.5 1.3a12.3 12.3 0 0 0 -6.2 0c-2.4 -1.6 -3.5 -1.3 -3.5 -1.3a4.2 4.2 0 0 0 -.1 3.2a4.6 4.6 0 0 0 -1.3 3.2c0 4.6 2.7 5.7 5.5 6c-.6 .6 -.6 1.2 -.5 2v3.5"
              />
            </svg>
            <span class="profile-modal-handle">{{ username }}</span>
          </div>
          <div class="profile-modal-pub">
            <router-link
              :to="{ name: 'RepoList' }"
              class="profile-modal-link profile-modal-repos"
            >
              <!-- Tabler: books -->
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
                  d="M5 4m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z"
                />
                <path
                  d="M9 4m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z"
                />
                <path d="M5 8h4" />
                <path d="M9 16h4" />
                <path
                  d="M13.803 4.56l2.184 -.53c.562 -.135 1.133 .19 1.282 .732l3.695 13.418a1.02 1.02 0 0 1 -.634 1.219l-.133 .041l-2.184 .53c-.562 .135 -1.133 -.19 -1.282 -.732l-3.695 -13.418a1.02 1.02 0 0 1 .634 -1.219l.133 -.041z"
                />
                <path d="M14 9l4 -1" />
                <path d="M16 16l3.923 -.98" />
              </svg>
              Manage your repos
            </router-link>
          </div>
        </template>
        <template v-else>
          <p class="profile-modal-hint">
            Open your private repos and edit notes.
          </p>
          <sign-in-github class="profile-modal-github-cta" />
        </template>
      </section>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button aria-label="Close"></button>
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
    var(--color-base-content) 14%,
    var(--color-base-200)
  );
  --pm-ink: var(--color-base-content);
  --pm-ink-soft: color-mix(
    in oklch,
    var(--color-base-content) 78%,
    var(--color-base-200)
  );
  --pm-accent: var(--link-accent);
  --pm-accent-wash: color-mix(
    in oklch,
    var(--link-accent) 12%,
    var(--color-base-200)
  );
  --pm-target: 2.75rem;
  --pm-radius: 4px;
}

.profile-modal-box {
  background: var(--color-base-200);
  border: 1px solid var(--pm-rule);
  border-radius: 6px;
  padding: 1.25rem 1.5rem 1.5rem;
  max-width: 30rem;
  box-shadow: 0 30px 60px -20px rgb(0 0 0 / 0.3);
  color: var(--pm-ink);
}

.profile-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;

  h3 {
    font-size: 1.5rem;
    line-height: 1.2;
    margin: 0;
    font-weight: 600;
  }
}

.profile-modal-x {
  display: grid;
  place-items: center;
  width: var(--pm-target);
  height: var(--pm-target);
  margin-right: -0.75rem;
  border: 0;
  border-radius: var(--pm-radius);
  background: transparent;
  cursor: pointer;
  color: var(--pm-ink-soft);
  transition:
    background 0.15s,
    color 0.15s;

  &:hover {
    background: var(--pm-accent-wash);
    color: var(--pm-accent);
  }
}

.profile-modal-account {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.25rem 0;

  & + & {
    border-top: 1px solid var(--pm-rule);
  }

  &:last-child {
    padding-bottom: 0;
  }
}

.profile-modal-account-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
}

.profile-modal-label {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pm-ink-soft);
}

/* The dot repeats what the word says; the word carries the meaning. */
.profile-modal-status {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: var(--pm-ink-soft);

  &::before {
    content: "";
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    border: 1.5px solid currentColor;
  }

  &.is-on::before {
    background: var(--pm-accent);
    border-color: var(--pm-accent);
  }
}

.profile-modal-hint {
  margin: 0;
  font-size: 1rem;
  line-height: 1.5;
  color: var(--pm-ink-soft);
}

.profile-modal-identity {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: var(--pm-target);
}

.profile-modal-handle {
  font-size: 1.15rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The signed-in row is rendered by vue-atproto-login: avatar, handle, sign out. */
.profile-modal-account :deep(.sign-in-atproto) {
  width: 100%;
}

.profile-modal-account :deep(.sign-in-atproto-signed-in) {
  min-height: var(--pm-target);
  gap: 0.75rem;

  > span {
    flex: 1;
    min-width: 0;
    font-size: 1.15rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  > button {
    min-height: var(--pm-target);
    padding-inline: 0.9rem;
    border: 1px solid var(--pm-rule);
    border-radius: var(--pm-radius);
    background: transparent;
    color: var(--pm-ink-soft);
    font-size: 0.95rem;
    font-weight: 400;
    box-shadow: none;

    &:hover {
      border-color: var(--pm-accent);
      color: var(--pm-accent);
      background: var(--pm-accent-wash);
    }
  }
}

.profile-modal-account :deep(.sign-in-atproto-avatar) {
  width: 2rem;
  height: 2rem;
}

.profile-modal-pub {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.5rem;
}

.profile-modal-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: var(--pm-target);
  padding: 0.5rem 1rem;
  font-size: 1rem;
  border-radius: var(--pm-radius);
  border: 1px solid var(--pm-rule);
  background: transparent;
  color: var(--pm-ink);
  cursor: pointer;
  text-decoration: none;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;

  svg {
    color: var(--pm-accent);
    flex: none;
  }

  &:hover {
    background: var(--pm-accent-wash);
    border-color: var(--pm-accent);
  }

  &:active {
    transform: translateY(1px);
  }
}

.profile-modal-github-cta {
  width: 100%;
  min-height: var(--pm-target);
  font-size: 1rem;
  gap: 0.5rem;
  border-radius: var(--pm-radius);
}

.profile-modal-x,
.profile-modal-link,
.profile-modal-account :deep(.sign-in-atproto-signed-in > button),
.profile-modal-github-cta {
  &:focus-visible {
    outline: 2px solid var(--pm-accent);
    outline-offset: 2px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .profile-modal-link,
  .profile-modal-x {
    transition: none;

    &:active {
      transform: none;
    }
  }
}
</style>
