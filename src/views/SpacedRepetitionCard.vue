<script lang="ts" setup>
import { useI18n } from "vue-i18n"

import FluxNote from "@/components/FluxNote.vue"
import SheetTitle from "@/components/SheetTitle.vue"
import SpaceSignInNotice from "@/components/SpaceSignInNotice.vue"
import FlipCardList from "@/modules/card/components/FlipCardList.vue"
import { useSpacedRepetitionCards } from "@/modules/card/hooks/useSpacedRepetitionCards"

defineProps<{
  user: string
  repo: string
}>()

const {
  cards,
  cardFileCount,
  isLoading,
  successRepetition,
  failRepetition,
  needsReview,
  needsCardsSignIn
} = useSpacedRepetitionCards()
const { t } = useI18n()
</script>

<template>
  <div class="spaced-repetition-card">
    <flux-note
      key="spaced-repetition-card"
      :user="user"
      :repo="repo"
      content=""
      :parse-content="false"
      :with-content="false"
    >
      <sheet-title title="Cards" />
      <space-sign-in-notice
        v-if="needsCardsSignIn"
        :message="t('cards-sync-notice')"
        :action="t('sign-in-again')"
      />
      <section
        v-if="isLoading"
        class="cards-loading"
        aria-busy="true"
        aria-label="Loading cards"
      >
        <div class="skeleton-header">
          <div class="skeleton h-3 w-24"></div>
          <div class="skeleton h-3 w-12"></div>
        </div>
        <div class="skeleton-card">
          <div class="skeleton h-3 w-40"></div>
          <div class="skeleton-question">
            <div class="skeleton h-5 w-full"></div>
            <div class="skeleton h-5 w-3/4"></div>
          </div>
          <div class="skeleton h-8 w-32 self-center rounded-full"></div>
        </div>
      </section>
      <section v-else-if="cards.length" class="cards">
        <flip-card-list
          :cards="cards"
          @success="successRepetition"
          @fail="failRepetition"
          @needs-review="needsReview"
        />
      </section>
      <section v-else-if="cardFileCount" class="cards-state">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
          <path d="M9 12l2 2l4 -4" />
        </svg>
        <p>No cards to review today!</p>
      </section>
      <section v-else class="cards-state">
        <p>No cards yet.</p>
        <p>
          Add markdown files under <code>_cards/</code>, each one written as
          <code>front ___ back ___ references</code>.
        </p>
      </section>
      <footer class="cards-footer">
        <router-link :to="{ name: 'NeedReviewCards', params: { user, repo } }">
          Cards to review
        </router-link>
      </footer>
    </flux-note>
  </div>
</template>

<style scoped lang="scss">
.spaced-repetition-card {
  display: flex;
  flex: 1;
}

// Same footprint as the card it stands in for, so nothing jumps when the
// cards arrive.
.cards-loading {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  .skeleton-header {
    display: flex;
    justify-content: space-between;
  }

  .skeleton-card {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    min-height: clamp(18rem, 48svh, 28rem);
    padding: clamp(1.25rem, 4vw, 2rem);
    border: 1px solid var(--color-base-300);
    border-radius: 0.75rem;
    background-color: var(--color-base-200);
  }

  .skeleton-question {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
    gap: 0.75rem;
  }

  .skeleton {
    background-color: color-mix(
      in oklab,
      var(--color-base-content) 10%,
      transparent
    );
  }
}

.cards-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 3rem 0 1rem;
  text-align: center;

  svg {
    margin-bottom: 0.5rem;
    color: var(--link-accent);
  }

  p {
    margin: 0 0 0.5rem;
  }

  p + p {
    color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
  }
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
