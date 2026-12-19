import { defineStore } from "pinia"

export type QuoteDraft = {
  user: string
  repo: string
  path: string
  text: string
}

export const useQuoteDraftStore = defineStore("QUOTE_DRAFT", {
  state: (): { draft: QuoteDraft | null } => ({ draft: null }),
  actions: {
    set(draft: QuoteDraft) {
      this.draft = draft
    },
    take(user: string, repo: string, path: string): QuoteDraft | null {
      const draft = this.draft
      if (
        !draft ||
        draft.user !== user ||
        draft.repo !== repo ||
        draft.path !== path
      ) {
        return null
      }
      this.draft = null
      return draft
    }
  }
})
