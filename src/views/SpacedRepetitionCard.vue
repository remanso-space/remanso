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
  <div class="spaced-repetition-card repo-note">
    <flux-note
      key="spaced-repetition-card"
      class="card-container"
      :user="user"
      :repo="repo"
      :with-content="false"
    >
      <sheet-title title="Cards" />
      <space-sign-in-notice
        v-if="needsCardsSignIn"
        :message="t('cards-sync-notice')"
        :action="t('sign-in-again')"
      />
      <section v-if="isLoading">Loading…</section>
      <section v-else-if="cards.length" class="cards">
        <flip-card-list
          :cards="cards"
          @success="successRepetition"
          @fail="failRepetition"
          @needs-review="needsReview"
        />
      </section>
      <section v-else-if="cardFileCount">No cards to review today!</section>
      <section v-else class="empty">
        <p>No cards yet.</p>
        <p>
          Add markdown files under <code>_cards/</code>, each one written as
          <code>front ___ back ___ references</code>.
        </p>
      </section>
      <router-link :to="{ name: 'NeedReviewCards', params: { user, repo } }">
        Cards to review
      </router-link>
    </flux-note>
  </div>
</template>

<style scoped lang="scss">
.spaced-repetition-card {
  display: flex;
  flex: 1;

  .card-container {
    display: flex;
    flex-direction: column;
  }

  .cards {
    flex: 1;
    display: flex;
  }
}
</style>
