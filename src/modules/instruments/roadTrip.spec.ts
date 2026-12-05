import { describe, expect, it } from "vitest"

import {
  boundsOf,
  DEFAULT_STOPS,
  formatKm,
  frameAt,
  isRoundTrip,
  kmSoFar,
  legKm,
  parseCoordinates,
  parseStops,
  routeSoFar,
  type Stop
} from "./roadTrip"

const stop = (place: string, lat: number, lon: number): Stop => ({
  when: "",
  place,
  lat,
  lon,
  story: ""
})

const tirano = stop("Tirano", 46.216, 10.166)
const stMoritz = stop("St. Moritz", 46.4978, 9.8372)
const tiranoAgain = stop("Tirano", 46.2178, 10.1708)

describe("parseCoordinates", () => {
  it("reads latitude then longitude, comma or space separated", () => {
    expect(parseCoordinates("46.216, 10.166")).toEqual({
      lat: 46.216,
      lon: 10.166
    })
    expect(parseCoordinates("-33.86 151.21")).toEqual({
      lat: -33.86,
      lon: 151.21
    })
  })

  it("rejects out-of-range values and plain integers", () => {
    expect(parseCoordinates("95.1, 10.2")).toBeNull()
    expect(parseCoordinates("46.1, 190.2")).toBeNull()
    expect(parseCoordinates("Via Stelvio, 9, 23037 Tirano")).toBeNull()
    expect(parseCoordinates("du 23 au 24")).toBeNull()
  })
})

describe("parseStops", () => {
  it("maps columns by their French or English header, in any order", () => {
    const stops = parseStops({
      header: ["Coordonnées", "Quand", "Récit", "Étape"],
      rows: [["46.216, 10.166", "du 23 au 24", "Hôtel Corona", "Tirano"]]
    })
    expect(stops).toEqual([
      {
        when: "du 23 au 24",
        place: "Tirano",
        lat: 46.216,
        lon: 10.166,
        story: "Hôtel Corona"
      }
    ])
  })

  it("falls back to when, place, coordinates, story without a header", () => {
    const stops = parseStops({
      header: [],
      rows: [["Day 1", "Lyon", "45.76, 4.84", "Dawn"]]
    })
    expect(stops[0]).toMatchObject({ when: "Day 1", place: "Lyon", lat: 45.76 })
  })

  it("finds the coordinates in any cell when the headers are unknown", () => {
    const stops = parseStops({
      header: ["A", "B", "C"],
      rows: [["Lyon", "x", "45.76, 4.84"]]
    })
    expect(stops[0]).toMatchObject({ lat: 45.76, lon: 4.84 })
  })

  it("skips rows without coordinates and keeps trip order", () => {
    const stops = parseStops({
      header: ["When", "Place", "Coordinates"],
      rows: [
        ["1", "B", "46.1, 10.1"],
        ["2", "Nowhere", "?"],
        ["3", "A", "45.1, 9.1"]
      ]
    })
    expect(stops.map((s) => s.place)).toEqual(["B", "A"])
  })

  it("falls back to the default trip on nothing usable", () => {
    expect(parseStops()).toBe(DEFAULT_STOPS)
    expect(parseStops({ header: [], rows: [["no", "coords"]] })).toBe(
      DEFAULT_STOPS
    )
  })
})

describe("distances", () => {
  it("measures a leg as the crow flies", () => {
    // Tirano to St. Moritz is about 40 km in a straight line.
    expect(legKm(tirano, stMoritz)).toBeGreaterThan(39)
    expect(legKm(tirano, stMoritz)).toBeLessThan(42)
    expect(legKm(tirano, tirano)).toBe(0)
  })

  it("adds up only the legs driven so far", () => {
    const stops = [tirano, stMoritz, tiranoAgain]
    expect(kmSoFar(stops, 0)).toBe(0)
    expect(kmSoFar(stops, 1)).toBeCloseTo(legKm(tirano, stMoritz))
    expect(kmSoFar(stops, 2)).toBeCloseTo(
      legKm(tirano, stMoritz) + legKm(stMoritz, tiranoAgain)
    )
    expect(kmSoFar(stops, 10)).toBe(kmSoFar(stops, 2))
  })

  it("rounds kilometres for reading", () => {
    expect(formatKm(1234.6)).toBe("1,235 km")
  })
})

describe("isRoundTrip", () => {
  it("is true when the trip ends where it began", () => {
    expect(isRoundTrip([tirano, stMoritz, tiranoAgain])).toBe(true)
  })

  it("needs a real loop, not an out-and-back of one leg", () => {
    expect(isRoundTrip([tirano, stMoritz])).toBe(false)
    expect(isRoundTrip([tirano, tiranoAgain])).toBe(false)
  })
})

describe("route and camera", () => {
  const stops = [tirano, stMoritz, tiranoAgain]

  it("draws only up to the reached stop, as lon/lat", () => {
    expect(routeSoFar(stops, 0)).toEqual([[10.166, 46.216]])
    expect(routeSoFar(stops, 1)).toEqual([
      [10.166, 46.216],
      [9.8372, 46.4978]
    ])
  })

  it("frames the first stop, then the leg just driven, then everything", () => {
    expect(frameAt(stops, 0)).toEqual([tirano])
    expect(frameAt(stops, 1)).toEqual([tirano, stMoritz])
    expect(frameAt(stops, 2)).toEqual(stops)
  })

  it("bounds a set of stops south-west to north-east", () => {
    expect(boundsOf(stops)).toEqual([
      [9.8372, 46.216],
      [10.1708, 46.4978]
    ])
  })
})
