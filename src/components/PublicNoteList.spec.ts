// @vitest-environment jsdom
import { mount } from "@vue/test-utils"
import { describe, expect, it } from "vitest"
import { createMemoryHistory, createRouter } from "vue-router"

import { PublicNoteListItem } from "@/modules/note/models/Note"

import PublicNoteList from "./PublicNoteList.vue"

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    {
      path: "/pub/:shortDid/:rkey/:slug?",
      name: "PublicNoteView",
      component: { template: "<div />" }
    }
  ]
})

const note = (
  rkey: string,
  publishedAt: string,
  excerpt?: string
): PublicNoteListItem => ({
  did: "did:plc:a",
  rkey,
  title: `Note ${rkey}`,
  publishedAt,
  createdAt: publishedAt,
  excerpt
})

const mountList = (notes: PublicNoteListItem[], groupByMonth = false) =>
  mount(PublicNoteList, {
    props: {
      notes,
      canLoadMore: false,
      onLoadMore: async () => {},
      groupByMonth
    },
    global: { plugins: [router] }
  })

describe("PublicNoteList", () => {
  it("heads each month and puts the day beside the title", () => {
    const wrapper = mountList(
      [
        note("c", "2026-08-08T00:00:00.000Z"),
        note("b", "2026-08-07T00:00:00.000Z"),
        note("b2", "2026-08-07T00:00:00.000Z"),
        note("a", "2026-07-31T00:00:00.000Z")
      ],
      true
    )

    expect(wrapper.findAll(".month-heading h2").map((h) => h.text())).toEqual([
      new Date("2026-08-08").toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      }),
      new Date("2026-07-31").toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      })
    ])
    const days = wrapper.findAll(".day")
    expect(wrapper.findAll(".day-number").map((d) => d.text())).toEqual([
      "08",
      "07",
      "31"
    ])
    // The second note of 7 August leaves its gutter empty.
    expect(days.map((d) => d.find("time").exists())).toEqual([
      true,
      true,
      false,
      true
    ])
    expect(days[3].find("time").attributes("datetime")).toBe("2026-07-31")
    expect(days[0].find(".day-weekday").text()).toBe(
      new Date("2026-08-08").toLocaleDateString(undefined, {
        weekday: "short",
        timeZone: "UTC"
      })
    )
  })

  it("lists flat, without days, when not grouped", () => {
    const wrapper = mountList([note("a", "2026-08-08T00:00:00.000Z")])

    expect(wrapper.find(".month-heading").exists()).toBe(false)
    expect(wrapper.find(".day").exists()).toBe(false)
  })

  it("shows the excerpt under the title when the API has one", () => {
    const wrapper = mountList([
      note("a", "2026-08-08T00:00:00.000Z", "Le début de la note."),
      note("b", "2026-08-07T00:00:00.000Z")
    ])

    expect(wrapper.findAll(".excerpt").map((e) => e.text())).toEqual([
      "Le début de la note."
    ])
  })
})
