import "notyf/notyf.min.css"
import "./styles/app.css"

import { createPinia } from "pinia"
import { createApp } from "vue"
import {
  atprotoLoginPlugin,
  bskyProfileResolver,
  combineResolvers,
  slingshotProfileResolver
} from "vue-atproto-login"
import { createI18n } from "vue-i18n"

import { messages } from "@/locales/message"
import { CARDS_SCOPE } from "@/modules/atproto/cardReviewSpace"
import { CLIENT_ID } from "@/modules/atproto/clientId"
import { FAVORITES_SCOPE } from "@/modules/atproto/favoriteSpace"
import {
  clearSession,
  loadSession,
  saveSession
} from "@/modules/atproto/service/atprotoSession"
import { router } from "@/router/router"
import { applyTheme, isDarkPreferred } from "@/theme.config"
import { pauseOtherMediaOnPlay } from "@/utils/pauseOtherMedia"

import App from "./App.vue"

applyTheme(isDarkPreferred())
pauseOtherMediaOnPlay(document)

// The OAuth client reads its scope from the HTTP cache; refresh it so the next launch signs in with the current scope.
if (!import.meta.env.DEV) fetch(CLIENT_ID, { cache: "reload" }).catch(() => {})

const i18n = createI18n({
  locale: "en",
  messages
})

createApp(App)
  .use(router)
  .use(i18n)
  .use(createPinia())
  .use(
    atprotoLoginPlugin({
      clientId: CLIENT_ID,
      dev: import.meta.env.DEV,
      // Must match client-metadata.json.
      scope: `atproto transition:generic ${FAVORITES_SCOPE} ${CARDS_SCOPE}`,
      // The identity hint stays in PouchDB, so a reload paints a handle before
      // any network call. The grant itself lives in the SDK's IndexedDB.
      storage: {
        load: () => loadSession(),
        save: ({ did, handle }) => saveSession(did, handle),
        // PouchDB answers with "did it remove anything", which the storage
        // contract has no use for.
        clear: async () => {
          await clearSession()
        }
      },
      // Slingshot answers handle and PDS, the appview answers the avatar —
      // which is the pair the app used before, one call each.
      resolveProfile: combineResolvers(
        slingshotProfileResolver(),
        bskyProfileResolver()
      )
    })
  )
  .mount("#app")
