"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  DEFAULT_CENTER,
  THAILAND_BOUNDS,
  ZOOM_BREAKOUT_THRESHOLD,
  clusterSpotsByDistance,
  getAddressFromLatLon,
  getClusterConfigByZoom,
  SpotPinData,
} from "./map/mapUtils";
import {
  createClusterIcon,
  createSpotPhotoIcon,
  createUserLocationIcon,
} from "./map/mapIcons";

export type { SpotPinData };

const LAST_LOCATION_KEY = "animal_spotting_last_location";

function getSavedInitialCenter(): [number, number] | null {
  try {
    const saved = localStorage.getItem(LAST_LOCATION_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (typeof parsed?.lat === "number" && typeof parsed?.lng === "number") {
      return [parsed.lat, parsed.lng];
    }
  } catch {
    // ignore
  }
  return null;
}

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface MapComponentProps {
  spots?: SpotPinData[];
  selectedSpotId?: string | null;
  animalPinMap?: Record<string, string>;
  onRightClick: (lat: number, lng: number, address: string) => void;
  onSelectSpot?: (spot: SpotPinData) => void;
  onSelectCategory?: (category: string) => void;
  zoomTrigger?: { type: "in" | "out"; timestamp: number } | null;
  flyToTarget?: {
    lat: number;
    lng: number;
    name?: string;
    timestamp: number;
  } | null;
  userLocation?: {
    lat: number;
    lng: number;
    timestamp: number;
  } | null;
  onMapCenterChange?: (center: { lat: number; lng: number }) => void;
}

export default function MapComponent({
  spots = [],
  selectedSpotId,
  animalPinMap,
  onRightClick,
  onSelectSpot,
  onSelectCategory,
  zoomTrigger,
  flyToTarget,
  userLocation,
  onMapCenterChange,
}: MapComponentProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const spotsLayerRef = useRef<L.LayerGroup | null>(null);
  const spotMarkersRef = useRef<
    Map<string, { marker: L.Marker; isActive: boolean; baseZIndex: number }>
  >(new Map());
  const lastRenderedZoomRef = useRef<number | null>(null);

  const latestRef = useRef({
    spots,
    selectedSpotId,
    animalPinMap,
    userLocation,
    onRightClick,
    onSelectSpot,
    onSelectCategory,
    onMapCenterChange,
  });
  latestRef.current = {
    spots,
    selectedSpotId,
    animalPinMap,
    userLocation,
    onRightClick,
    onSelectSpot,
    onSelectCategory,
    onMapCenterChange,
  };

  const renderUserMarker = (
    map: L.Map,
    loc: { lat: number; lng: number },
    shouldFly = true
  ) => {
    try {
      localStorage.setItem(
        LAST_LOCATION_KEY,
        JSON.stringify({ lat: loc.lat, lng: loc.lng })
      );
    } catch {
      // ignore
    }

    if (shouldFly) {
      map.flyTo([loc.lat, loc.lng], Math.max(map.getZoom(), 16), {
        duration: 0.9,
      });
    }

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([loc.lat, loc.lng]);
      return;
    }

    userMarkerRef.current = L.marker([loc.lat, loc.lng], {
      icon: createUserLocationIcon(),
      zIndexOffset: 1500,
    })
      .bindTooltip("You are here", { direction: "top", offset: [0, -8] })
      .addTo(map);
  };

  const updateMarkers = (force = false) => {
    const map = mapRef.current;
    const layer = spotsLayerRef.current;
    if (!map || !layer) return;

    const currentZoom = Math.round(map.getZoom());
    if (!force && lastRenderedZoomRef.current === currentZoom) return;
    lastRenderedZoomRef.current = currentZoom;

    layer.clearLayers();
    spotMarkersRef.current.clear();

    const {
      spots: currentSpots,
      selectedSpotId: activeId,
      animalPinMap: pinMap,
    } = latestRef.current;

    // ซูมออก (< ZOOM_BREAKOUT_THRESHOLD): ยุบรวมเป็นก้อนเดียวตามระยะทางจริง
    if (currentZoom < ZOOM_BREAKOUT_THRESHOLD) {
      const { radiusMeters, mergeAllCategories } =
        getClusterConfigByZoom(currentZoom);

      const clusters = clusterSpotsByDistance(
        currentSpots,
        radiusMeters,
        mergeAllCategories,
        pinMap
      );

      clusters.forEach((cluster) => {
        if (Number.isNaN(cluster.centerLat) || Number.isNaN(cluster.centerLng))
          return;

        const count = cluster.spots.length;
        const singleSpot = count === 1 ? cluster.spots[0] : null;
        const isActive = Boolean(singleSpot && singleSpot.id === activeId);
        const iconCode = cluster.pinName || "ph:paw-print-fill";
        const baseZIndex = Math.min(count * 10, 500);

        // ยิ่งซูมออก (currentZoom น้อย) หมุดยิ่งใหญ่ขึ้น + บวกเพิ่มตามจำนวนจุดในกลุ่ม
        const zoomScaleBoost = Math.max(0, 16 - currentZoom) * 0.8; // smaller growth per zoom level
        const countBoost = Math.min(count * 0.8, 6);
        const clusterSize = Math.min(44, Math.round(32 + zoomScaleBoost + countBoost));

        const marker = L.marker([cluster.centerLat, cluster.centerLng], {
          icon: createClusterIcon({
            iconCode,
            count,
            isActive,
            size: clusterSize,
          }),
          zIndexOffset: isActive ? 1000 : baseZIndex,
        });

        marker.on("click", () => {
          const nextZoom =
            currentZoom <= 10
              ? currentZoom + 3
              : currentZoom <= 15
              ? ZOOM_BREAKOUT_THRESHOLD
              : Math.min(currentZoom + 1, 18);

          map.flyTo([cluster.centerLat, cluster.centerLng], nextZoom, {
            duration: 0.7,
          });

          latestRef.current.onSelectCategory?.(cluster.category);
          if (singleSpot) {
            latestRef.current.onSelectSpot?.(singleSpot);
          }
        });

        if (singleSpot) {
          spotMarkersRef.current.set(singleSpot.id, {
            marker,
            isActive,
            baseZIndex,
          });
        }
        layer.addLayer(marker);
      });
      return;
    }

    // ซูมใกล้ (>= ZOOM_BREAKOUT_THRESHOLD): แตกออกเป็นหมุดรูปถ่ายสัตว์แต่ละจุด
    currentSpots.forEach((spot) => {
      if (Number.isNaN(spot.lat) || Number.isNaN(spot.lng)) return;

      const isActive = spot.id === activeId;
      const firstCat = Array.isArray(spot.category)
        ? spot.category[0]
        : spot.category;
      const fallbackIconCode =
        pinMap?.[firstCat?.toLowerCase() || ""] ||
        spot.pinName ||
        "ph:paw-print-fill";

      const marker = L.marker([spot.lat, spot.lng], {
        icon: createSpotPhotoIcon({
          photoUrl: spot.photoUrl || spot.images?.[0] || "",
          fallbackIconCode,
          isActive,
        }),
        zIndexOffset: isActive ? 1000 : 0,
      });

      marker.on("click", () => latestRef.current.onSelectSpot?.(spot));
      spotMarkersRef.current.set(spot.id, { marker, isActive, baseZIndex: 0 });
      layer.addLayer(marker);
    });
  };

  // Initial Map Setup
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const savedCenter = getSavedInitialCenter();
    const initialCenter: L.LatLngExpression = latestRef.current.userLocation
      ? [
          latestRef.current.userLocation.lat,
          latestRef.current.userLocation.lng,
        ]
      : savedCenter ?? DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 17,
      minZoom: 6,
      maxZoom: 19,
      maxBounds: THAILAND_BOUNDS,
      maxBoundsViscosity: 0.8,
      zoomControl: false,
      doubleClickZoom: false,
      preferCanvas: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    spotsLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    updateMarkers(true);
    if (latestRef.current.userLocation) {
      renderUserMarker(map, latestRef.current.userLocation, false);
    }

    const onZoomEnd = () => updateMarkers(false);
    const onMoveEnd = () => {
      const c = map.getCenter();
      latestRef.current.onMapCenterChange?.({ lat: c.lat, lng: c.lng });
    };

    map.on("zoomend", onZoomEnd);
    map.on("moveend", onMoveEnd);

    const timer = setTimeout(() => map.invalidateSize(), 150);

    map.on("dblclick", async (e) => {
      const { lat, lng } = e.latlng;
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng]).addTo(map);
      }
      const address = await getAddressFromLatLon(lat, lng);
      latestRef.current.onRightClick(lat, lng, address);
    });

    return () => {
      clearTimeout(timer);
      map.off("zoomend", onZoomEnd);
      map.off("moveend", onMoveEnd);
      spotMarkersRef.current.clear();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Rebuild markers only when spots or animal icon map change
  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
    updateMarkers(true);
  }, [spots, animalPinMap]);

  // Toggle .is-active & zIndexOffset in-place (zero flicker)
  useEffect(() => {
    spotMarkersRef.current.forEach((entry, id) => {
      const nextActive = id === selectedSpotId;
      if (entry.isActive === nextActive) return;
      entry.isActive = nextActive;
      entry.marker.getElement()?.classList.toggle("is-active", nextActive);
      entry.marker.setZIndexOffset(nextActive ? 1000 : entry.baseZIndex);
    });
  }, [selectedSpotId]);

  // Zoom control buttons
  useEffect(() => {
    if (!mapRef.current || !zoomTrigger) return;
    if (zoomTrigger.type === "in") mapRef.current.zoomIn();
    else mapRef.current.zoomOut();
  }, [zoomTrigger]);

  // Fly to searched location
  useEffect(() => {
    if (!mapRef.current || !flyToTarget) return;
    const { lat, lng, name } = flyToTarget;

    mapRef.current.flyTo([lat, lng], 17, { duration: 1.0 });

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    }

    if (name) {
      markerRef.current.bindPopup(name).openPopup();
    }
  }, [flyToTarget]);

  // User location dot
  useEffect(() => {
    if (!mapRef.current || !userLocation) return;
    renderUserMarker(mapRef.current, userLocation, true);
  }, [userLocation]);

  return (
    <div
      ref={containerRef}
      id="map"
      className="w-full h-full absolute inset-0 z-0 isolate"
    />
  );
}