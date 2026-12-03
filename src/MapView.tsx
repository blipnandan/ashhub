import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MarkerClusterer } from '@googlemaps/markerclusterer'
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMapEvents,
} from 'react-leaflet'
import { googleMapId, googleMapsKeyPresent, loadGoogleLibraries } from './mapsApi'
import type { FacilityKind, LatLng, RouteResult } from './types'

export type MapMarker = {
  id: string
  name: string
  kind: FacilityKind | 'batch' | 'pickup'
  position: LatLng
  detail?: string
  tonnes?: number
  insideRadius?: boolean
}

export type HeatZone = {
  id: string
  material: 'ash' | 'bagasse'
  position: LatLng
  tonnes: number
}

type RadiusFilter = { center: LatLng; km: number }
type MapViewProps = {
  markers: MapMarker[]
  center?: LatLng
  zoom?: number
  selectedMarkerId?: string | null
  onMarkerSelect?: (marker: MapMarker) => void
  onPinSelect?: (position: LatLng) => void
  pin?: LatLng | null
  heatZones?: HeatZone[]
  heatMode?: 'ash' | 'bagasse'
  radius?: RadiusFilter | null
  route?: RouteResult | null
  waypoints?: LatLng[]
  clusterMarkers?: boolean
  className?: string
  onMapError?: (message: string) => void
}

const defaultCenter: LatLng = { lat: 15.76, lng: 76.67 }
const esriRoadTiles = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
const esriSatelliteTiles = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const esriRoadAttribution = '&copy; Esri, HERE, Garmin, USGS, NGA, EPA, USDA, NPS'
const esriAttribution = '&copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics'

function haversineKm(a: LatLng, b: LatLng) {
  const radians = (value: number) => value * Math.PI / 180
  const dLat = radians(b.lat - a.lat)
  const dLng = radians(b.lng - a.lng)
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

function markerElement(marker: MapMarker, inside: boolean, selected: boolean) {
  const element = document.createElement('div')
  element.className = [
    'ash-map-marker',
    `shape-${marker.kind}`,
    inside ? 'inside-radius' : '',
    marker.kind === 'mill' && !inside ? 'outside-radius' : '',
    selected ? 'is-selected' : '',
  ].filter(Boolean).join(' ')
  element.setAttribute('aria-label', marker.name)
  return element
}

function GoogleMap({
  markers,
  center,
  zoom,
  selectedMarkerId,
  onMarkerSelect,
  onPinSelect,
  pin,
  heatZones,
  heatMode,
  radius,
  route,
  waypoints,
  clusterMarkers,
  mapType,
  onMapError,
}: MapViewProps & {
  mapType: 'roadmap' | 'satellite'
  onMapError?: (message: string) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const markerLibRef = useRef<google.maps.MarkerLibrary | null>(null)
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([])
  const clusterRef = useRef<MarkerClusterer | null>(null)
  const overlayRef = useRef<google.maps.MVCObject[]>([])
  const pinListenerRef = useRef<google.maps.MapsEventListener | null>(null)
  const [ready, setReady] = useState(false)
  const onMarkerSelectRef = useRef(onMarkerSelect)
  const onPinSelectRef = useRef(onPinSelect)
  const onMapErrorRef = useRef(onMapError)

  onMarkerSelectRef.current = onMarkerSelect
  onPinSelectRef.current = onPinSelect
  onMapErrorRef.current = onMapError

  useEffect(() => {
    let active = true
    void loadGoogleLibraries()
      .then(({ maps, marker }) => {
        if (!active || !containerRef.current) return
        markerLibRef.current = marker
        mapRef.current = new maps.Map(containerRef.current, {
          center: center ?? defaultCenter,
          zoom: zoom ?? 8,
          mapId: googleMapId,
          mapTypeId: mapType,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          clickableIcons: false,
        })
        pinListenerRef.current = mapRef.current.addListener('click', (event: google.maps.MapMouseEvent) => {
          const location = event.latLng?.toJSON()
          if (location) onPinSelectRef.current?.(location)
        })
        setReady(true)
      })
      .catch(() => {
        if (active) {
          onMapErrorRef.current?.('Google Maps unavailable. Using Leaflet.')
        }
      })
    return () => {
      active = false
      pinListenerRef.current?.remove()
      clusterRef.current?.clearMarkers()
      markersRef.current.forEach((marker) => { marker.map = null })
      overlayRef.current.forEach((overlay) => {
        if (overlay instanceof google.maps.Circle || overlay instanceof google.maps.Polyline) {
          overlay.setMap(null)
        }
      })
    }
  }, [])

  useEffect(() => {
    mapRef.current?.setMapTypeId(mapType)
  }, [mapType, ready])

  useEffect(() => {
    if (center) mapRef.current?.setCenter(center)
  }, [center, ready])

  useEffect(() => {
    const map = mapRef.current
    const markerLibrary = markerLibRef.current
    if (!ready || !map || !markerLibrary) return
    clusterRef.current?.clearMarkers()
    markersRef.current.forEach((marker) => { marker.map = null })
    markersRef.current = []

    const allMarkers: MapMarker[] = pin
      ? [...markers, { id: '__selected-pin__', name: 'Selected location', kind: 'batch', position: pin }]
      : markers
    const nextMarkers = allMarkers.map((item) => {
      const inside = !radius || item.kind !== 'mill' || haversineKm(radius.center, item.position) <= radius.km
      const marker = new markerLibrary.AdvancedMarkerElement({
        map: clusterMarkers ? null : map,
        position: item.position,
        title: item.name,
        gmpClickable: true,
        content: markerElement(item, inside, item.id === selectedMarkerId),
      })
      marker.addEventListener('gmp-click', () => onMarkerSelectRef.current?.(item), { once: true })
      return marker
    })
    markersRef.current = nextMarkers
    if (clusterMarkers) {
      clusterRef.current = new MarkerClusterer({
        map,
        markers: nextMarkers,
        renderer: {
          render: ({ count, position }) => {
            const content = document.createElement('div')
            content.className = 'ash-map-cluster'
            content.textContent = String(count)
            return new markerLibrary.AdvancedMarkerElement({ position, content })
          },
        },
      })
    }
    return () => {
      clusterRef.current?.clearMarkers()
      nextMarkers.forEach((marker) => { marker.map = null })
    }
  }, [markers, ready, clusterMarkers, selectedMarkerId, pin, radius])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    overlayRef.current.forEach((overlay) => {
      if (overlay instanceof google.maps.Circle || overlay instanceof google.maps.Polyline) {
        overlay.setMap(null)
      }
    })
    const overlays: google.maps.MVCObject[] = []
    if (radius) {
      overlays.push(new google.maps.Circle({
        map,
        center: radius.center,
        radius: radius.km * 1000,
        strokeColor: '#5B8A5E',
        strokeOpacity: 0.85,
        strokeWeight: 1,
        fillColor: '#5B8A5E',
        fillOpacity: 0.08,
        clickable: false,
      }))
    }
    for (const zone of heatZones ?? []) {
      if (heatMode && zone.material !== heatMode) continue
      overlays.push(new google.maps.Circle({
        map,
        center: zone.position,
        radius: Math.max(900, Math.sqrt(Math.max(zone.tonnes, 0)) * 550),
        strokeColor: zone.material === 'ash' ? '#D9531E' : '#C9B27C',
        strokeOpacity: 0.7,
        strokeWeight: 1,
        fillColor: zone.material === 'ash' ? '#D9531E' : '#C9B27C',
        fillOpacity: 0.24,
        clickable: false,
      }))
    }
    if (route?.path.length) {
      overlays.push(new google.maps.Polyline({
        map,
        path: route.path,
        strokeColor: '#D9531E',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        clickable: false,
      }))
    } else if (waypoints && waypoints.length > 1) {
      overlays.push(new google.maps.Polyline({
        map,
        path: waypoints,
        strokeColor: '#D9531E',
        strokeOpacity: 0.8,
        strokeWeight: 3,
        clickable: false,
      }))
    }
    overlayRef.current = overlays
    return () => overlays.forEach((overlay) => {
      if (overlay instanceof google.maps.Circle || overlay instanceof google.maps.Polyline) {
        overlay.setMap(null)
      }
    })
  }, [ready, radius, heatZones, heatMode, route, waypoints])

  return <div ref={containerRef} className="map-canvas google-map-canvas" role="application" aria-label="Interactive Google map" />
}

function LeafletEvents({ onPinSelect }: { onPinSelect?: (position: LatLng) => void }) {
  useMapEvents({
    click(event) {
      onPinSelect?.({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })
  return null
}

function RecenterMap({ center }: { center?: LatLng }) {
  const map = useMapEvents({})
  useEffect(() => {
    if (center) map.setView(center, map.getZoom())
  }, [center?.lat, center?.lng, map])
  return null
}

function LeafletMap({
  markers,
  center,
  zoom,
  selectedMarkerId,
  onMarkerSelect,
  onPinSelect,
  pin,
  heatZones,
  heatMode,
  radius,
  route,
  waypoints,
  mapType,
}: MapViewProps & { mapType: 'roadmap' | 'satellite' }) {
  const [tileError, setTileError] = useState(false)
  useEffect(() => setTileError(false), [mapType])
  const allMarkers: MapMarker[] = pin
    ? [...markers, { id: '__selected-pin__', name: 'Selected location', kind: 'batch', position: pin }]
    : markers
  const routePositions = route?.path.length ? route.path : waypoints ?? []

  return (
    <MapContainer center={center ?? defaultCenter} zoom={zoom ?? 8} scrollWheelZoom={false} className="map-canvas leaflet-map">
      <LeafletEvents onPinSelect={onPinSelect} />
      <RecenterMap center={center} />
      <TileLayer
        attribution={mapType === 'roadmap' ? esriRoadAttribution : esriAttribution}
        url={mapType === 'roadmap' ? esriRoadTiles : esriSatelliteTiles}
        eventHandlers={{ tileerror: () => setTileError(true) }}
      />
      {tileError && <span className="map-tile-alert">Map tiles unavailable</span>}
      {allMarkers.map((item) => {
        const inside = !radius || item.kind !== 'mill' || haversineKm(radius.center, item.position) <= radius.km
        const selected = item.id === selectedMarkerId
        const icon = L.divIcon({
          className: 'ash-marker-container',
          html: `<span class="ash-map-marker shape-${item.kind}${inside ? ' inside-radius' : ''}${selected ? ' is-selected' : ''}"></span>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        })
        return (
          <Marker
            key={item.id}
            position={item.position}
            icon={icon}
            eventHandlers={{ click: () => onMarkerSelect?.(item) }}
            title={item.name}
          />
        )
      })}
      {radius && (
        <Circle
          center={radius.center}
          radius={radius.km * 1000}
          pathOptions={{ color: '#5B8A5E', fillColor: '#5B8A5E', fillOpacity: 0.08, weight: 1 }}
        />
      )}
      {(heatZones ?? []).filter((zone) => !heatMode || zone.material === heatMode).map((zone) => (
        <Circle
          key={zone.id}
          center={zone.position}
          radius={Math.max(900, Math.sqrt(Math.max(zone.tonnes, 0)) * 550)}
          pathOptions={{
            color: zone.material === 'ash' ? '#D9531E' : '#C9B27C',
            fillColor: zone.material === 'ash' ? '#D9531E' : '#C9B27C',
            fillOpacity: 0.24,
            weight: 1,
          }}
        />
      ))}
      {routePositions.length > 1 && <Polyline positions={routePositions} pathOptions={{ color: '#D9531E', weight: 4 }} />}
    </MapContainer>
  )
}

export default function MapView(props: MapViewProps) {
  const [provider, setProvider] = useState<'google' | 'leaflet'>('leaflet')
  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap')
  const onMapErrorRef = useRef(props.onMapError)
  onMapErrorRef.current = props.onMapError

  useEffect(() => {
    if (!googleMapsKeyPresent || !googleMapId) return
    let active = true
    void loadGoogleLibraries()
      .then(() => { if (active) setProvider('google') })
      .catch(() => {
        if (!active) return
        onMapErrorRef.current?.('Google Maps unavailable. Using Leaflet.')
      })
    return () => { active = false }
  }, [])

  return (
    <div className={`map-view ${props.className ?? ''}`}>
      <div className="map-view-tools">
        <div className="map-type-toggle" role="group" aria-label="Map type">
          <button type="button" aria-pressed={mapType === 'roadmap'} onClick={() => setMapType('roadmap')}>
            {provider === 'google' ? 'Roadmap (Google)' : 'Roadmap (Esri)'}
          </button>
          <button type="button" aria-pressed={mapType === 'satellite'} onClick={() => setMapType('satellite')}>
            {provider === 'google' ? 'Satellite (Google)' : 'Satellite (Esri)'}
          </button>
        </div>
      </div>
      {provider === 'google' ? (
        <GoogleMap {...props} mapType={mapType} />
      ) : (
        <LeafletMap {...props} mapType={mapType} />
      )}
    </div>
  )
}
