import { ref, watch } from "vue"

const storageKey = (user: string, repo: string) =>
  `remanso:fleeting-draft:${user}:${repo}`

/**
 * The unsaved fleeting note, mirrored to localStorage on every keystroke so a
 * reload or a closed tab never loses it. Cleared only once the commit lands.
 */
export const useFleetingDraft = (user: string, repo: string) => {
  const key = storageKey(user, repo)
  const draft = ref(localStorage.getItem(key) ?? "")

  watch(draft, (value) => {
    if (value.trim()) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  })

  const hasDraft = draft.value.trim() !== ""

  const clearDraft = () => {
    draft.value = ""
    localStorage.removeItem(key)
  }

  return { draft, hasDraft, clearDraft }
}
