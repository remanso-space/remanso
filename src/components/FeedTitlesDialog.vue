<script lang="ts" setup>
import { computed, reactive, ref, useTemplateRef, watch } from "vue"
import { useAtprotoLogin } from "vue-atproto-login"

import {
  fetchPublication,
  MAX_DESCRIPTION,
  MAX_TITLE,
  type Publication,
  savePublication
} from "@/modules/atproto/publication"
import { confirmMessage } from "@/utils/notif"

const props = defineProps<{ did: string; name: string; handle?: string }>()
const open = defineModel<boolean>("open", { required: true })

const { getSession } = useAtprotoLogin()
const dialog = useTemplateRef<HTMLDialogElement>("dialog")

const form = reactive<Required<Publication>>({
  notes: { title: "", description: "" },
  recordings: { title: "", description: "" }
})
const loading = ref(false)
const saving = ref(false)
const error = ref<string>()

const feeds = computed(() => {
  const by = props.handle ? ` by @${props.handle}` : ""
  return [
    {
      key: "notes" as const,
      legend: "Notes feed",
      titlePlaceholder: `${props.name} · Remanso`,
      descriptionPlaceholder: `Notes published on Remanso${by}`
    },
    {
      key: "recordings" as const,
      legend: "Recordings feed",
      titlePlaceholder: `${props.name} · Remanso recordings`,
      descriptionPlaceholder: `Recordings published on Remanso${by}`
    }
  ]
})

const fill = (publication: Publication) => {
  for (const key of ["notes", "recordings"] as const) {
    form[key].title = publication[key]?.title ?? ""
    form[key].description = publication[key]?.description ?? ""
    form[key].category = publication[key]?.category
  }
}

const load = async () => {
  loading.value = true
  error.value = undefined
  try {
    fill(await fetchPublication(props.did))
  } catch (e) {
    error.value = `Couldn't load your current titles: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    loading.value = false
  }
}

watch(open, (isOpen) => {
  const el = dialog.value
  if (!el) return
  if (isOpen && !el.open) {
    el.showModal()
    void load()
  } else if (!isOpen && el.open) {
    el.close()
  }
})

const save = async () => {
  saving.value = true
  error.value = undefined
  try {
    const session = await getSession()
    if (!session || session.did !== props.did) {
      throw new Error("Sign in again with this account to save")
    }
    await savePublication(session, form)
    confirmMessage("Feed titles saved")
    open.value = false
  } catch (e) {
    error.value = `Couldn't save: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal modal-bottom sm:modal-middle"
    aria-labelledby="feed-titles-heading"
    @close="open = false"
  >
    <form class="modal-box feed-titles" @submit.prevent="save">
      <h2 id="feed-titles-heading" class="heading">Feed titles</h2>
      <p class="intro">
        What feed readers and podcast apps call your feeds. Leave a field empty
        to keep the name shown in grey.
      </p>

      <fieldset
        v-for="feed in feeds"
        :key="feed.key"
        class="fieldset"
        :disabled="loading || saving"
      >
        <legend class="fieldset-legend">{{ feed.legend }}</legend>
        <label class="label" :for="`${feed.key}-title`">Title</label>
        <input
          :id="`${feed.key}-title`"
          v-model="form[feed.key].title"
          class="input w-full"
          :maxlength="MAX_TITLE"
          :placeholder="feed.titlePlaceholder"
        />
        <label class="label" :for="`${feed.key}-description`">
          Description
        </label>
        <textarea
          :id="`${feed.key}-description`"
          v-model="form[feed.key].description"
          class="textarea w-full"
          rows="2"
          :maxlength="MAX_DESCRIPTION"
          :placeholder="feed.descriptionPlaceholder"
        ></textarea>
      </fieldset>

      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <p class="note">
        Readers pick up a change at their next refresh, within about ten
        minutes.
      </p>

      <div class="modal-action">
        <button type="button" class="btn btn-ghost" @click="open = false">
          Cancel
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="loading || saving"
          :aria-busy="saving"
        >
          <span v-if="saving" class="loading loading-spinner loading-sm"></span>
          Save
        </button>
      </div>
    </form>
    <form method="dialog" class="modal-backdrop">
      <button type="submit">Close</button>
    </form>
  </dialog>
</template>

<style scoped lang="scss">
.feed-titles {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.heading {
  margin: 0;
  font-size: 1.25rem;
}

.intro,
.note {
  margin: 0;
  font-size: 0.875rem;
  opacity: 0.8;
}

.fieldset-legend {
  font-size: 1rem;
}

.input,
.textarea {
  font-size: 1rem;
}

.error {
  margin: 0;
  color: var(--color-error);
}
</style>
