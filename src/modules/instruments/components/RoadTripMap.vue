<script setup lang="ts">
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl"
import { onBeforeUnmount, onMounted, ref, watch } from "vue"

import { boundsOf, frameAt, routeSoFar, type Stop } from "../roadTrip"

const props = defineProps<{
  stops: Stop[]
  /** Index of the stop the trip has reached; later stops stay hidden. */
  reached: number
}>()

// Free vector tiles from OpenStreetMap data: no key, nothing to configure.
const STYLES = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark"
}
const STOP_ZOOM = 11
const PADDING = 40
const SOURCE = "trip-route"

const container = ref<HTMLElement | null>(null)
let map: MapLibreMap | null = null
let markers: Marker[] = []
let observer: MutationObserver | undefined
let unmounted = false

const scheme = (): keyof typeof STYLES =>
  getComputedStyle(document.documentElement).colorScheme.includes("dark")
    ? "dark"
    : "light"

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * MapLibre paints with its own colour parser, which knows neither oklch nor
 * relative colours. Let the browser resolve `--link-accent`, then read the
 * pixel back as plain rgb.
 */
const accentRgb = (): string => {
  const probe = document.createElement("span")
  probe.style.color = "var(--link-accent)"
  container.value?.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()

  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) return color
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

const routeData = () => ({
  type: "Feature" as const,
  properties: {},
  geometry: {
    type: "LineString" as const,
    coordinates: routeSoFar(props.stops, props.reached)
  }
})

/** Re-run after every style swap: setStyle drops sources and layers. */
const addRoute = () => {
  if (!map || map.getSource(SOURCE)) return
  map.addSource(SOURCE, { type: "geojson", data: routeData() })
  const casing = scheme() === "dark" ? "#000000" : "#ffffff"
  map.addLayer({
    id: `${SOURCE}-casing`,
    type: "line",
    source: SOURCE,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": casing, "line-width": 7, "line-opacity": 0.8 }
  })
  map.addLayer({
    id: SOURCE,
    type: "line",
    source: SOURCE,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": accentRgb(), "line-width": 4 }
  })
}

const showMarkers = () => {
  markers.forEach((marker, index) => {
    const element = marker.getElement()
    element.hidden = index > props.reached
    element.toggleAttribute("data-current", index === props.reached)
  })
}

const frame = (animate: boolean) => {
  if (!map) return
  const duration = animate && !reducedMotion() ? 1200 : 0
  const stops = frameAt(props.stops, props.reached)
  if (stops.length === 1) {
    map.flyTo({
      center: [stops[0].lon, stops[0].lat],
      zoom: STOP_ZOOM,
      duration
    })
    return
  }
  map.fitBounds(boundsOf(stops), {
    padding: PADDING,
    maxZoom: STOP_ZOOM,
    duration
  })
}

onMounted(async () => {
  const [maplibre, { default: workerUrl }] = await Promise.all([
    import("maplibre-gl"),
    import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
    import("maplibre-gl/dist/maplibre-gl.css")
  ])
  if (unmounted || !container.value) return

  // The bundle finds its worker next to itself, which a Vite build breaks.
  maplibre.setWorkerUrl(workerUrl)

  const first = props.stops[0]
  map = new maplibre.Map({
    container: container.value,
    style: STYLES[scheme()],
    center: [first.lon, first.lat],
    zoom: STOP_ZOOM,
    cooperativeGestures: true,
    attributionControl: { compact: true }
  })
  map.addControl(
    new maplibre.NavigationControl({ showCompass: false }),
    "top-right"
  )

  markers = props.stops.map((stop, index) => {
    const element = document.createElement("div")
    element.className = "trip-pin"
    element.style.zIndex = String(index)
    element.setAttribute("role", "img")
    element.setAttribute("aria-label", `${index + 1}. ${stop.place}`)
    const head = document.createElement("span")
    head.className = "trip-pin-head"
    const label = document.createElement("span")
    label.className = "trip-pin-label"
    label.textContent = String(index + 1)
    head.append(label)
    element.append(head)
    return new maplibre.Marker({ element, anchor: "bottom" })
      .setLngLat([stop.lon, stop.lat])
      .addTo(map!)
  })
  showMarkers()

  map.on("style.load", addRoute)
  map.once("load", () => {
    frame(false)
    // Compact attribution opens itself on load, hiding a third of a map this
    // small. The ⓘ button still credits OpenStreetMap.
    container.value
      ?.querySelector(".maplibregl-compact-show")
      ?.classList.remove("maplibregl-compact-show")
  })

  let current = scheme()
  observer = new MutationObserver(() => {
    const next = scheme()
    if (next === current || !map) return
    current = next
    map.setStyle(STYLES[next])
  })
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class", "style"]
  })
})

watch(
  () => props.reached,
  () => {
    if (!map) return
    map.getSource<GeoJSONSource>(SOURCE)?.setData(routeData())
    showMarkers()
    frame(true)
  }
)

onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  map?.remove()
  map = null
  markers = []
})
</script>

<template>
  <div ref="container" class="road-trip-map h-full w-full" />
</template>

<style scoped>
/* MapLibre owns the marker element's transform: style the head inside it. */
:global(.trip-pin) {
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.75rem;
}
:global(.trip-pin[hidden]) {
  display: none;
}
:global(.trip-pin-head) {
  display: grid;
  place-items: center;
  width: 1.875rem;
  height: 1.875rem;
  border: 2px solid var(--color-base-100);
  border-radius: 50% 50% 50% 0;
  background: var(--link-accent);
  color: var(--color-base-100);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.35);
  /* Turn around the tip, then put the tip on the anchor (bottom centre). */
  transform-origin: 0 100%;
  translate: 0.9375rem 0.4rem;
  rotate: -45deg;
  transition: scale 160ms ease-out;
}
:global(.trip-pin[data-current] .trip-pin-head) {
  scale: 1.2;
  background: var(--color-base-content);
}
:global(.trip-pin-label) {
  rotate: 45deg;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: reduce) {
  :global(.trip-pin-head) {
    transition: none;
  }
}
</style>
