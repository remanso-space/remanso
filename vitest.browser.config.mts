import path from "node:path"

import vue from "@vitejs/plugin-vue"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "node-fetch": "isomorphic-fetch"
    }
  },
  // Screenshots depend on the font stack of the machine that took them, so the
  // reference images only hold on the machine that generated them. CI runs the
  // behaviour, this flag turns the pixel comparisons off there.
  define: {
    "import.meta.env.VITEST_CI": JSON.stringify(Boolean(process.env.CI))
  },
  // The data worker imports these only once a spec reaches PouchDB, so a cold
  // cache (CI) discovers them mid-run, re-optimizes and reloads the page,
  // which fails whichever spec is importing at that moment.
  optimizeDeps: {
    include: ["pouchdb-browser", "pouchdb-adapter-indexeddb"]
  },
  test: {
    include: ["src/**/*.browser.spec.ts"],
    setupFiles: ["./src/test/browser.setup.ts"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "firefox" }],
      expect: {
        toMatchScreenshot: {
          comparatorName: "pixelmatch",
          comparatorOptions: { allowedMismatchedPixelRatio: 0.02 }
        }
      }
    }
  }
})
