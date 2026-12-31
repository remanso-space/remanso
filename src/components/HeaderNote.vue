<script lang="ts" setup>
import { onClickOutside, onKeyStroke } from "@vueuse/core"
import { computed, ref, useTemplateRef } from "vue"

import FontChange from "@/components/FontChange.vue"
import HomeButton from "@/components/HomeButton.vue"
import ShareNote from "@/components/ShareNote.vue"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"

defineProps<{ user: string; repo: string }>()

const store = useUserRepoStore()
const hasCards = computed(() =>
  store.files.some(
    (file) => file.path?.startsWith("_cards/") && file.path.endsWith(".md")
  )
)

const menu = useTemplateRef<HTMLDetailsElement>("menu")
const isMenuOpen = ref(false)

const closeMenu = () => {
  if (menu.value) menu.value.open = false
}

onClickOutside(menu, closeMenu)
onKeyStroke("Escape", () => {
  if (!isMenuOpen.value) return
  closeMenu()
  menu.value?.querySelector("summary")?.focus()
})

const openShare = () => {
  closeMenu()
  ;(
    document.getElementById("share_modal") as HTMLDialogElement | null
  )?.showModal()
}
</script>

<template>
  <header class="header-note">
    <home-button />
    <div class="header-actions">
      <button
        class="btn btn-ghost btn-circle text-base-content"
        title="Style settings"
        aria-label="Style settings"
        onclick="font_modal.showModal()"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="icon icon-tabler icons-tabler-outline icon-tabler-typography"
          width="30"
          height="30"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M4 20l3 0" />
          <path d="M14 20l7 0" />
          <path d="M6.9 15l6.9 0" />
          <path d="M10.2 6.3l5.8 13.7" />
          <path d="M5 20l6 -16l2 0l7 16" />
        </svg>
      </button>
      <router-link
        class="btn btn-ghost btn-circle"
        :to="{ name: 'FluxNoteView', params: { user, repo } }"
        title="Repo home"
        aria-label="Repo home"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="30"
          height="30"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M5 12l-2 0l9 -9l9 9l-2 0" />
          <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" />
          <path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" />
        </svg>
      </router-link>
      <details
        ref="menu"
        class="dropdown dropdown-end"
        @toggle="isMenuOpen = menu?.open ?? false"
      >
        <summary
          class="btn btn-ghost btn-circle"
          title="More"
          aria-label="More"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="icon icon-tabler icons-tabler-outline icon-tabler-menu-2"
          >
            <path d="M4 6l16 0" />
            <path d="M4 12l16 0" />
            <path d="M4 18l16 0" />
          </svg>
        </summary>
        <ul class="menu dropdown-content note-menu" @click="closeMenu">
          <li>
            <router-link :to="{ name: 'DraftNotes', params: { user, repo } }">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="icon icon-tabler icon-tabler-notes"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                stroke-width="1.5"
                stroke="currentColor"
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="5" y="3" width="14" height="18" rx="2" />
                <line x1="9" y1="7" x2="15" y2="7" />
                <line x1="9" y1="11" x2="15" y2="11" />
                <line x1="9" y1="15" x2="13" y2="15" />
              </svg>
              Drafts
            </router-link>
          </li>
          <li>
            <router-link :to="{ name: 'TodoNotes', params: { user, repo } }">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="icon icon-tabler icons-tabler-outline icon-tabler-list-check"
                aria-hidden="true"
              >
                <path d="M3.5 5.5l1.5 1.5l2.5 -2.5" />
                <path d="M3.5 11.5l1.5 1.5l2.5 -2.5" />
                <path d="M3.5 17.5l1.5 1.5l2.5 -2.5" />
                <path d="M11 6l9 0" />
                <path d="M11 12l9 0" />
                <path d="M11 18l9 0" />
              </svg>
              Todo
            </router-link>
          </li>
          <li v-if="hasCards">
            <router-link
              :to="{ name: 'SpacedRepetitionCard', params: { user, repo } }"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="icon icon-tabler icons-tabler-outline icon-tabler-cards"
                aria-hidden="true"
              >
                <path
                  d="M3.604 7.197l7.138 -3.109a.96 .96 0 0 1 1.27 .527l4.924 11.902a1 1 0 0 1 -.514 1.304l-7.137 3.109a.96 .96 0 0 1 -1.271 -.527l-4.924 -11.903a1 1 0 0 1 .514 -1.304z"
                />
                <path d="M15 4h1a1 1 0 0 1 1 1v3.5" />
                <path
                  d="M20 6c.264 .112 .52 .217 .768 .315a1 1 0 0 1 .53 1.311l-2.298 5.374"
                />
              </svg>
              Cards
            </router-link>
          </li>
          <li>
            <router-link
              :to="{ name: 'FleetingNotes', params: { user, repo } }"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="icon icon-tabler icon-tabler-mailbox"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                stroke-width="1.5"
                stroke="currentColor"
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M10 21v-6.5a3.5 3.5 0 0 0 -7 0v6.5h18v-6a4 4 0 0 0 -4 -4h-10.5"
                />
                <path d="M12 11v-8h4l2 2l-2 2h-4" />
                <path d="M6 15h1" />
              </svg>
              Inbox
            </router-link>
          </li>
          <li>
            <button type="button" @click.stop="openShare">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="icon icon-tabler icon-tabler-share"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                stroke-width="1.5"
                stroke="currentColor"
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="6" r="3" />
                <circle cx="18" cy="18" r="3" />
                <line x1="8.7" y1="10.7" x2="15.3" y2="7.3" />
                <line x1="8.7" y1="13.3" x2="15.3" y2="16.7" />
              </svg>
              Share this view
            </button>
          </li>
        </ul>
      </details>
    </div>
    <share-note />
    <dialog id="font_modal" class="modal">
      <div class="modal-box w-10/12 max-w-2xl">
        <h3 class="text-lg font-bold">Style settings</h3>
        <font-change />
      </div>
      <form method="dialog" class="modal-backdrop">
        <button></button>
      </form>
    </dialog>
  </header>
</template>

<style scoped lang="scss">
.header-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;

  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  button,
  summary {
    color: var(--link-accent);
  }

  summary {
    list-style: none;

    &::-webkit-details-marker {
      display: none;
    }
  }

  .note-menu {
    z-index: 20;
    width: max-content;
    min-width: 12rem;
    margin-top: 0.25rem;
    padding: 0.5rem;
    border: 1px solid var(--color-base-300);
    border-radius: var(--radius-box, 0.5rem);
    background-color: var(--color-base-100);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);

    a,
    button {
      gap: 0.75rem;
      color: var(--color-base-content);
    }

    svg {
      color: var(--link-accent);
    }
  }

  // RouterLink marks the current view with aria-current="page", which DaisyUI
  // paints as .btn-active: the repo-root link sat filled on every note.
  :deep(.btn-ghost[aria-current]:not(:hover, :focus-visible)) {
    --btn-bg: transparent;
    --btn-border: transparent;
  }

  // Touch screens keep :hover on the last tapped button, leaving a grey disc
  // behind; keep the background for keyboard focus only.
  @media (hover: none) {
    :deep(.btn-ghost:not(:focus-visible)) {
      background-color: transparent;
      border-color: transparent;
      box-shadow: none;
    }
  }
}
</style>
