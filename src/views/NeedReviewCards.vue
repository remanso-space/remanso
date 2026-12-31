<script setup lang="ts">
import { computed, reactive, watch } from "vue"

import { noteEventBus } from "@/bus/noteEventBus"
import FluxNote from "@/components/FluxNote.vue"
import SheetTitle from "@/components/SheetTitle.vue"
import { data } from "@/data/data"
import { DataType } from "@/data/DataType.enum"
import { useFile } from "@/hooks/useFile.hook"
import { useNeedReviewCards } from "@/modules/card/hooks/useNeedReviewCards"
import { useRepetitionSync } from "@/modules/card/hooks/useRepetitionSync"
import { RepetitionCard } from "@/modules/card/models/RepetitionCard"
import { parseCardContent } from "@/modules/card/services/parseCardContent"
import { cardPathFromId } from "@/modules/card/services/repetitionSync"
import { useUserRepoStore } from "@/modules/repo/store/userRepo.store"

const props = defineProps<{
  user: string
  repo: string
}>()

const store = useUserRepoStore()
const { cardsToReview, isReady, execute } = useNeedReviewCards(
  props.user,
  props.repo
)
const { sync } = useRepetitionSync()

const cardFiles = computed(() =>
  store.files.filter(
    (file) => file.path?.startsWith("_cards/") && file.path.endsWith(".md")
  )
)

// A card flagged on another device: pull the reader's space before listing.
watch(
  () => store.filesLoaded,
  async (loaded) => {
    if (!loaded || !cardFiles.value.length) return
    await sync(cardFiles.value.flatMap((file) => (file.path ? [file.path] : [])))
    await execute()
  },
  { immediate: true }
)

/** The card's leading heading, or its first line, keyed by Path. */
const titles = reactive<Record<string, string>>({})

const titleOf = (raw: string) => {
  const firstLine = parseCardContent(raw)
    .front.split("\n")
    .find((line) => line.trim())
  return firstLine?.replace(/^#+\s*/, "").trim() || undefined
}

watch(
  () => [cardsToReview.value, cardFiles.value] as const,
  ([cards, files]) => {
    for (const card of cards) {
      const path = cardPathFromId(props.user, props.repo, card._id ?? "")
      const sha = files.find((file) => file.path === path)?.sha
      if (!path || !sha || path in titles) continue
      titles[path] = ""
      useFile(sha, false)
        .getRawContent()
        .then((raw) => {
          titles[path] = (raw && titleOf(raw)) || ""
        })
    }
  },
  { immediate: true }
)

const flagged = computed(() =>
  cardsToReview.value.flatMap((card) => {
    const path = cardPathFromId(props.user, props.repo, card._id ?? "")
    if (!card._id || !path) return []
    return [
      {
        id: card._id,
        path,
        name:
          titles[path] ||
          path.replace(/^_cards\//, "").replace(/\.md$/, "")
      }
    ]
  })
)

const openCard = (path: string) =>
  noteEventBus.emit({ path, user: props.user, repo: props.repo })

const putBack = async (id: string, path: string) => {
  const repetition = await data.get<DataType.RepetitionCard, RepetitionCard>(
    id
  )
  if (!repetition) return
  await data.update<DataType.RepetitionCard, RepetitionCard>({
    ...repetition,
    needsReview: false,
    updatedAt: new Date().toISOString()
  })
  cardsToReview.value = cardsToReview.value.filter((card) => card._id !== id)
  sync([path])
}
</script>

<template>
  <div class="needs-review-cards">
    <flux-note
      key="needs-review-cards"
      :user="user"
      :repo="repo"
      content=""
      :parse-content="false"
      :with-content="false"
    >
      <sheet-title title="Flagged cards">
        <p>
          Flagged cards stay out of the deck. Fix them, then put them back.
        </p>
      </sheet-title>
      <div
        v-if="!isReady"
        class="review-loading"
        aria-busy="true"
        aria-label="Loading flagged cards"
      >
        <div class="skeleton h-4 w-3/4"></div>
        <div class="skeleton h-4 w-1/2"></div>
        <div class="skeleton h-4 w-2/3"></div>
      </div>
      <TransitionGroup
        v-else-if="flagged.length"
        tag="ul"
        name="review-row"
        class="review-list"
      >
        <li v-for="card in flagged" :key="card.id">
          <button type="button" class="card-name" @click="openCard(card.path)">
            {{ card.name }}
          </button>
          <button
            type="button"
            class="btn btn-sm btn-ghost put-back"
            @click="putBack(card.id, card.path)"
          >
            Put back in the deck
          </button>
        </li>
      </TransitionGroup>
      <p v-else class="review-empty">No flagged cards.</p>
      <footer class="cards-footer">
        <router-link
          :to="{ name: 'SpacedRepetitionCard', params: { user, repo } }"
        >
          Back to Cards
        </router-link>
      </footer>
    </flux-note>
  </div>
</template>

<style scoped lang="scss">
.needs-review-cards {
  display: flex;
  flex: 1;
}

.review-loading {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 0.75rem 0;

  .skeleton {
    background-color: color-mix(
      in oklab,
      var(--color-base-content) 10%,
      transparent
    );
  }
}

.review-list {
  position: relative;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    width: 100%;
    min-height: 3.25rem;
    border-bottom: 1px solid var(--color-base-300);
  }
}

.card-name {
  min-height: 2.75rem;
  text-align: left;
  color: var(--link-accent);
  overflow-wrap: anywhere;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--link-accent);
    outline-offset: 2px;
  }
}

.put-back {
  flex-shrink: 0;
  min-height: 2.75rem;
}

// A row put back fades out and the rows below close the gap.
.review-row-move {
  transition: transform var(--dur-base) var(--ease-in-out);
}

.review-row-leave-active {
  position: absolute;
  transition: opacity var(--dur-fast) var(--ease-out);
}

.review-row-leave-to {
  opacity: 0;
}

.review-empty {
  padding: 2rem 0;
  text-align: center;
  color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
}

.cards-footer {
  display: flex;
  justify-content: center;
  padding: 2rem 0;

  a {
    color: var(--link-accent);
  }
}
</style>
