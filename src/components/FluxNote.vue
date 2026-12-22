<script lang="ts" setup>
import { computed, onMounted, onUnmounted, toRefs, watch } from "vue"

import HeaderNote from "@/components/HeaderNote.vue"
import SignInGithub from "@/components/SignInGithub.vue"
import SkeletonLoader from "@/components/SkeletonLoader.vue"
import StackedNote from "@/components/StackedNote.vue"
import { useGitHubLogin } from "@/hooks/useGitHubLogin.hook"
import { useLinks } from "@/hooks/useLinks.hook"
import { markdownBuilder } from "@/hooks/useMarkdown.hook"
import { useMarkdownPostRender } from "@/hooks/useMarkdownPostRender.hook"
import { useNoteView } from "@/hooks/useNoteView.hook"
import { useResizeContainer } from "@/hooks/useResizeContainer.hook"
import { useResolveLiveNotes } from "@/hooks/useResolveLiveNotes.hook"
import { useRouteQueryStackedNotes } from "@/hooks/useRouteQueryStackedNotes.hook"
import { useVisitRepo } from "@/modules/history/hooks/useVisitRepo.hook"
import CacheAllNotes from "@/modules/note/components/CacheAllNote.vue"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"
import { useUserSettings } from "@/modules/user/hooks/useUserSettings.hook"

const props = withDefaults(
  defineProps<{
    user: string
    repo: string
    content?: string | null
    parseContent?: boolean
    withContent?: boolean
    withHeader?: boolean
  }>(),
  {
    content: null,
    parseContent: true,
    withContent: true,
    withHeader: true
  }
)

const user = computed(() => props.user)
const repo = computed(() => props.repo)

const refProps = toRefs(props)
const store = useUserRepoStore()
useUserSettings()
const { visitRepo } = useVisitRepo({ user: user, repo: repo })
const { toHTML } = markdownBuilder(repo)
const { listenToClick } = useLinks("note-display")
const {
  stackedNotes,
  justAddedNote,
  scrollToFocusedNote,
  scrollToLastStackedNote
} = useRouteQueryStackedNotes()

// A living link arrives with paths in `?notes`; resolve them to the latest
// shas, then focus the deepest note just like an ordinary shared link does.
useResolveLiveNotes(() => scrollToLastStackedNote())

const { titles } = useNoteView()
const { isLogged } = useGitHubLogin()
useResizeContainer("note-container", stackedNotes)

const renderedContent = computed(() =>
  props.content !== null
    ? props.parseContent
      ? toHTML(props.content)
      : props.content
    : store.readme
)

const hasContent = computed(() => !!renderedContent.value)

type ContentState =
  | "loading"
  | "network-error"
  | "load-error"
  | "not-found"
  | "empty"
  | "content"
  | "none"

/**
 * A `content` prop is a list the parent assembled from the file tree (Inbox,
 * Drafts): when it is empty the folder may be empty or the tree may still be in
 * flight, and neither says anything about the repo being private. Only the
 * README path can tell a repo is not accessible.
 */
const contentState = computed<ContentState>(() => {
  if (props.content !== null) {
    if (!props.withContent) return "none"
    if (hasContent.value) return "content"
    if (store.filesLoaded) return "empty"
    if (store.filesError === "network") return "network-error"
    if (store.filesError) return "load-error"
    return "loading"
  }

  if (renderedContent.value === undefined) return "loading"
  if (!props.withContent) return "none"
  if (hasContent.value) return "content"
  if (store.loadError === "network") return "network-error"
  return "not-found"
})

useMarkdownPostRender(renderedContent, () => ".note-display", {
  onReady: () => listenToClick(),
  tikz: true,
  macroplan: true,
  // The repo README sits at the root, so only its directory matters here — any
  // root-level filename resolves its images the same way. A `content` prop is a
  // list this component assembled, not a file: nothing to resolve against.
  repoMedia: () => (props.content === null ? "README.md" : null)
})

watch(
  [refProps.user, refProps.repo],
  () => {
    store.setUserRepo(props.user, props.repo)
  },
  { immediate: true }
)

const retryLoad = () => {
  store.setUserRepo(props.user, props.repo)
}

onMounted(() => {
  visitRepo()
  scrollToLastStackedNote()
})

onUnmounted(() => {
  store.resetFiles()
})
</script>

<template>
  <main class="flux-note repo-note content note-container">
    <div class="note readme">
      <header-note v-if="withHeader" class="header" :user="user" :repo="repo" />
      <div class="repo-title-breadcrumb">
        <a
          class="title-stacked-note-link"
          @click.prevent="scrollToFocusedNote()"
          >{{ repo }}</a
        >
      </div>
      <div class="repo-title">
        <div class="repo-header">
          <h1 class="heading-1">
            {{ repo }}
          </h1>
          · {{ user }}
        </div>
        <cache-all-notes />
      </div>
      <slot />
      <skeleton-loader v-if="contentState === 'loading'" />
      <div
        v-else-if="
          contentState === 'network-error' || contentState === 'load-error'
        "
        class="repo-network-error"
      >
        <p v-if="contentState === 'network-error'">
          Couldn't reach GitHub. Check your connection.
        </p>
        <p v-else>Couldn't load this repository's files.</p>
        <button class="btn btn-primary" @click="retryLoad">Retry</button>
      </div>
      <div v-else-if="contentState === 'empty'" class="repo-empty">
        <slot name="empty"><p>Nothing here yet.</p></slot>
      </div>
      <div v-else-if="contentState === 'not-found'" class="repo-not-found">
        <template v-if="isLogged">
          <p>This repository is not accessible.</p>
        </template>
        <template v-else>
          <p>This repository is private. Sign in to view it.</p>
          <sign-in-github />
        </template>
      </div>
      <p
        v-else-if="contentState === 'content'"
        class="note-display"
        v-html="renderedContent"
      />
    </div>
    <stacked-note
      v-for="(stackedNote, index) in stackedNotes"
      :key="stackedNote"
      class="note"
      :class="{ 'note-enter': stackedNote === justAddedNote }"
      :index="index"
      :sha="stackedNote"
      :user="user"
      :repo="repo"
      :title="titles[stackedNote]"
    />
  </main>
</template>

<style lang="scss">
$header-height: 40px;

@keyframes note-enter {
  from {
    opacity: 0;
    transform: translate(var(--note-enter-x, 8px), var(--note-enter-y, 0));
  }
}

@media (max-width: 768px) {
  .flux-note {
    --note-enter-x: 0;
    --note-enter-y: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .flux-note {
    --note-enter-x: 0;
    --note-enter-y: 0;
  }
}

// Loading the readme: a static placeholder with one slow breath instead of
// DaisyUI's shimmer sweep.
.flux-note .skeleton {
  background-image: none;
  animation: skeleton-breathe 1.6s ease-in-out infinite alternate;
}

@keyframes skeleton-breathe {
  to {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .flux-note .skeleton {
    animation: none;
  }
}

.flux-note {
  display: flex;
  flex: 1;

  .heading-1 {
    display: inline-block;
  }

  &.content {
    .title,
    h1,
    h2,
    h3,
    h4,
    h5,
    h6,
    strong {
      color: var(--color-base-content);
    }

    table {
      color: var(--color-base-content);
      background-color: var(--color-base-100);

      thead {
        th {
          color: var(--color-base-content);
        }
      }
    }

    blockquote {
      background-color: var(--color-base-100);
      color: var(--color-base-content);
    }
  }

  .header {
    height: $header-height;
  }

  .readme {
    position: sticky;
    left: 0;
    top: 0;
    padding: 0 2rem;
    scrollbar-width: none;

    .repo-title {
      margin-top: 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;

      .title {
        margin-bottom: 0;
      }

      .title,
      .subtitle {
        text-align: center;
      }

      img {
        vertical-align: middle;
      }
    }
  }

  .repo-not-found,
  .repo-network-error {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding: 2rem 0;
    color: var(--color-base-content);
  }

  .repo-empty {
    padding: 2rem 0;
    text-align: center;
    opacity: 0.7;
  }

  .note-display {
    padding-bottom: 2rem;
  }

  .note {
    display: flex;
    flex-direction: column;
    overflow-y: auto;

    // A note opened from a link settles in beside its parent while the strip
    // glides to it. Short: opening notes is the core, repeated gesture.
    &.note-enter {
      animation: note-enter var(--dur-fast) var(--ease-out) backwards;
    }

    .title {
      text-align: left;
    }
  }

  @media screen and (min-width: 769px) {
    background-color: var(--note-canvas-bg);

    .repo-title-breadcrumb {
      padding: 0.5rem 1rem 0;
      transform-origin: 0 0;
      transform: rotate(90deg);
      font-size: 0.8em;

      a {
        color: var(--color-base-content);
        display: block;
        text-align: center;
      }
    }

    .note {
      min-width: var(--note-width);
      max-width: var(--note-width);
      background-color: var(--color-base-100);
    }

    .readme {
      box-shadow: var(--note-sheet-shadow);
    }
  }
}

@media print, screen and (max-width: 768px) {
  .flux-note {
    .readme {
      padding: 0 0.75rem;
      position: relative;
    }
  }

  .flux-note {
    flex-wrap: wrap;
  }

  .note {
    width: 100vw;
    height: 100svh;
    overflow-y: visible;
  }

  .repo-title-breadcrumb {
    display: none;
    visibility: hidden;
  }
}
</style>
