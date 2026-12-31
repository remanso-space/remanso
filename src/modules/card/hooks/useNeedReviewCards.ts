import { useAsyncState } from "@vueuse/core"

import { data } from "@/data/data"
import { DataType } from "@/data/DataType.enum"
import { RepetitionCard } from "@/modules/card/models/RepetitionCard"
import { repoCardPrefix } from "@/modules/card/services/repetitionSync"

export const useNeedReviewCards = (owner: string, repo: string) => {
  const {
    state: cardsToReview,
    isReady,
    execute
  } = useAsyncState(async () => {
    const repetitions = await data.getAll<
      DataType.RepetitionCard,
      RepetitionCard
    >({
      prefix: repoCardPrefix(owner, repo)
    })

    return repetitions.filter((repetition) => repetition.needsReview)
  }, [])

  return {
    cardsToReview,
    isReady,
    execute
  }
}
