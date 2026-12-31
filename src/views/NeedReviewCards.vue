<script setup lang="ts">
import { computed } from "vue"

import FluxNote from "@/components/FluxNote.vue"
import SheetTitle from "@/components/SheetTitle.vue"
import { useNeedReviewCards } from "@/modules/card/hooks/useNeedReviewCards"
import { cardPathFromId } from "@/modules/card/services/repetitionSync"

const props = defineProps<{
  user: string
  repo: string
}>()

const { cardsToReview } = useNeedReviewCards(props.user, props.repo)
const cardNames = computed(() =>
  cardsToReview.value.map((card) => ({
    id: card._id,
    name: cardPathFromId(props.user, props.repo, card._id ?? "")
  }))
)
</script>

<template>
  <div class="needs-review-cards">
    <flux-note
      key="needs-review-cards"
      class="card-container"
      :user="user"
      :repo="repo"
      :with-content="false"
    >
      <sheet-title title="Cards to review" />
      <ul>
        <li v-for="card in cardNames" :key="card.id">
          {{ card.name }}
        </li>
      </ul>
    </flux-note>
  </div>
</template>
