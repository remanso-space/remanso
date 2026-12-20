// @vitest-environment jsdom
import { mount } from "@vue/test-utils"
import { describe, expect, it } from "vitest"

import RoadTripInstrument from "@/modules/instruments/components/RoadTripInstrument.vue"
import type { InstrumentTable } from "@/modules/instruments/sibling"
import { tableSibling } from "@/test/instrumentSibling"

const table: InstrumentTable = {
  header: ["Quand", "Étape", "Coordonnées", "Récit"],
  rows: [
    ["du 23 au 24", "Tirano", "46.216, 10.166", "Hôtel Corona"],
    ["du 24 au 25", "St. Moritz", "46.4978, 9.8372", "Hôtel Soldanella"],
    ["du 25 au 27", "Tirano", "46.2178, 10.1708", "Casa Armida"]
  ]
}

// WebGL does not exist in jsdom: the map is the browser's business.
const mountTrip = (sibling = tableSibling(table)) =>
  mount(RoadTripInstrument, {
    props: { args: "", name: "road-trip", sibling },
    global: { stubs: { RoadTripMap: true } }
  })

type Wrapper = ReturnType<typeof mountTrip>

const next = (wrapper: Wrapper) =>
  wrapper.get('button[aria-label="Next stop"]').trigger("click")

describe("RoadTripInstrument", () => {
  it("hides the table it reads and starts at the first stop", () => {
    const sibling = tableSibling(table)
    const wrapper = mountTrip(sibling)
    expect(sibling.style.display).toBe("none")
    expect(wrapper.get(".trip-progress").text()).toBe("Stop 1 / 3")
    expect(wrapper.get(".trip-place").text()).toBe("Tirano")
    expect(wrapper.get(".trip-story").text()).toBe("Hôtel Corona")
    expect(wrapper.find(".trip-km").exists()).toBe(false)
    expect(wrapper.find(".trip-end").exists()).toBe(false)
  })

  it("hands the map every stop and how far the trip has got", async () => {
    const wrapper = mountTrip()
    const map = wrapper.findComponent({ name: "RoadTripMap" })
    expect(map.props("stops")).toHaveLength(3)
    expect(map.props("reached")).toBe(0)
    await next(wrapper)
    expect(map.props("reached")).toBe(1)
  })

  it("tells the distance driven so far at each stop", async () => {
    const wrapper = mountTrip()
    await next(wrapper)
    expect(wrapper.get(".trip-when").text()).toBe("du 24 au 25 ·")
    expect(wrapper.get(".trip-place").text()).toBe("St. Moritz")
    expect(wrapper.get(".trip-km").text()).toBe(
      "40 km so far, as the crow flies"
    )
  })

  it("closes the loop at the last stop", async () => {
    const wrapper = mountTrip()
    await next(wrapper)
    await next(wrapper)
    expect(wrapper.get(".trip-progress").text()).toBe("Stop 3 / 3")
    expect(wrapper.get(".trip-end").text()).toBe(
      "Round trip: 2 legs, 81 km as the crow flies, back in Tirano."
    )
    expect(
      wrapper.get('button[aria-label="Next stop"]').attributes("disabled")
    ).toBeDefined()
  })

  it("steps back and restarts", async () => {
    const wrapper = mountTrip()
    await next(wrapper)
    await next(wrapper)
    await wrapper.get('button[aria-label="Previous stop"]').trigger("click")
    expect(wrapper.get(".trip-progress").text()).toBe("Stop 2 / 3")
    await wrapper.get('button[aria-label="Restart"]').trigger("click")
    expect(wrapper.get(".trip-progress").text()).toBe("Stop 1 / 3")
  })

  it("names start and end of a one-way trip", async () => {
    const wrapper = mountTrip(
      tableSibling({
        header: ["When", "Place", "Coordinates"],
        rows: [
          ["1", "Lyon", "45.764, 4.8357"],
          ["2", "Annecy", "45.8992, 6.1294"]
        ]
      })
    )
    await next(wrapper)
    expect(wrapper.get(".trip-end").text()).toMatch(
      /^1 leg, \d+ km as the crow flies, from Lyon to Annecy\.$/
    )
  })

  it("falls back to a default trip without a table", () => {
    const wrapper = mount(RoadTripInstrument, {
      props: { args: "", name: "map" },
      global: { stubs: { RoadTripMap: true } }
    })
    expect(wrapper.get(".trip-progress").text()).toBe("Stop 1 / 3")
  })
})
