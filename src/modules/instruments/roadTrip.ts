import type { InstrumentTable } from "./sibling"

/**
 * A road trip told one stop at a time: the note lists where the trip slept,
 * in order, and the map only draws the legs already driven. The whole route
 * appears once the last stop is reached.
 *
 * Distances are straight legs between stops, as the crow flies — an order of
 * magnitude of the ground covered, not what the odometer said.
 */
export interface Stop {
  /** When the trip was there, in the note's own words ("du 23 au 24"). */
  when: string
  /** Where it stopped — a town, a hotel. */
  place: string
  lat: number
  lon: number
  /** One line of what happened there. */
  story: string
}

export const DEFAULT_STOPS: Stop[] = [
  {
    when: "Day 1",
    place: "Lyon",
    lat: 45.764,
    lon: 4.8357,
    story: "Leaving at dawn."
  },
  {
    when: "Day 2",
    place: "Annecy",
    lat: 45.8992,
    lon: 6.1294,
    story: "A swim in the lake."
  },
  {
    when: "Day 3",
    place: "Chamonix",
    lat: 45.9237,
    lon: 6.8694,
    story: "Mont Blanc under cloud."
  }
]

/**
 * Both numbers need decimals: that is what tells `46.216, 10.166` apart from
 * an address like `Via Stelvio, 9, 23037` sitting in another cell.
 */
const COORDINATES =
  /(?<![\d.])(-?\d{1,3}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)(?![\d.])/

/** Read `46.216, 10.166` — latitude first, as every map app copies it. */
export const parseCoordinates = (
  text: string
): { lat: number; lon: number } | null => {
  const match = COORDINATES.exec(text)
  if (!match) return null
  const lat = Number(match[1])
  const lon = Number(match[2])
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return { lat, lon }
}

type Column = "when" | "place" | "coordinates" | "story"

const HEADERS: Record<Column, RegExp> = {
  when: /^(when|date|day|quand|jour|nuits?|nights?)$/i,
  place: /^(place|stop|where|lieu|étape|etape|où|ou|ville|city|hôtel|hotel)$/i,
  coordinates:
    /^(coordinates|coords?|gps|position|lat.*|coordonnées|coordonnees)$/i,
  story: /^(story|note|notes|what|récit|recit|histoire|texte|text)$/i
}

/** Positional order when the header says nothing: a list, or odd names. */
const POSITIONAL: Column[] = ["when", "place", "coordinates", "story"]

const columnsOf = (header: string[]): Record<Column, number> => {
  const found = Object.fromEntries(
    (Object.keys(HEADERS) as Column[]).map((column) => [
      column,
      header.findIndex((name) => HEADERS[column].test(name.trim()))
    ])
  ) as Record<Column, number>

  const named = Object.values(found).filter((index) => index >= 0).length
  if (found.coordinates >= 0 && named >= 2) return found
  return Object.fromEntries(
    POSITIONAL.map((column, index) => [column, index])
  ) as Record<Column, number>
}

/** Read `| Quand | Étape | Coordonnées | Récit |` rows, in trip order. */
export const parseStops = (table?: InstrumentTable): Stop[] => {
  if (!table) return DEFAULT_STOPS
  const columns = columnsOf(table.header)
  const cell = (row: string[], column: Column) =>
    columns[column] >= 0 ? (row[columns[column]] ?? "").trim() : ""

  const stops = table.rows.flatMap((row): Stop[] => {
    const position =
      parseCoordinates(cell(row, "coordinates")) ??
      row.map(parseCoordinates).find((found) => found !== null)
    if (!position) return []
    return [
      {
        when: cell(row, "when"),
        place: cell(row, "place"),
        ...position,
        story: cell(row, "story")
      }
    ]
  })

  return stops.length > 0 ? stops : DEFAULT_STOPS
}

const EARTH_RADIUS_KM = 6371
const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Great-circle distance between two stops, in kilometres. */
export const legKm = (from: Stop, to: Stop): number => {
  const dLat = radians(to.lat - from.lat)
  const dLon = radians(to.lon - from.lon)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(from.lat)) *
      Math.cos(radians(to.lat)) *
      Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}

/** Kilometres driven once the trip has reached stop `reached` (0-based). */
export const kmSoFar = (stops: Stop[], reached: number): number => {
  let total = 0
  for (let i = 1; i <= Math.min(reached, stops.length - 1); i++) {
    total += legKm(stops[i - 1], stops[i])
  }
  return total
}

/** Closer than this, the last stop counts as back where the trip began. */
const LOOP_KM = 2

export const isRoundTrip = (stops: Stop[]): boolean =>
  stops.length > 2 && legKm(stops[0], stops[stops.length - 1]) < LOOP_KM

/** The line drawn so far: every stop up to and including `reached`. */
export const routeSoFar = (
  stops: Stop[],
  reached: number
): [number, number][] =>
  stops.slice(0, reached + 1).map((stop) => [stop.lon, stop.lat])

/** South-west and north-east corners around a set of stops. */
export const boundsOf = (
  stops: Stop[]
): [[number, number], [number, number]] => {
  const lons = stops.map((stop) => stop.lon)
  const lats = stops.map((stop) => stop.lat)
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)]
  ]
}

/**
 * What the camera should frame at stop `reached`: the first stop alone, then
 * the leg just driven, then the whole trip once it is over.
 */
export const frameAt = (stops: Stop[], reached: number): Stop[] => {
  if (reached >= stops.length - 1) return stops
  if (reached <= 0) return stops.slice(0, 1)
  return stops.slice(reached - 1, reached + 1)
}

export const formatKm = (km: number): string =>
  `${Math.round(km).toLocaleString("en-US")} km`
