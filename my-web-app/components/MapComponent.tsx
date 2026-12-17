"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { AnimalItem } from "./spotModal/SpotModal";

L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

export interface SpotPinData {
  id: string;
  title: string;
  author: { name: string; avatar?: string };
  description: string;
  images: string[];
  category: string[];
  pinName?: string;
  lat: number;
  lng: number;
  address?: string;
  photoUrl?: string;
  date?: string;
  createdAt?: string;
  animals?: AnimalItem[];
}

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

// จุดเริ่มต้น: มจธ. บางมด
const pinCenter: [number, number] = [13.651028246362888, 100.49416681954621];

// ขอบเขตประเทศไทย (Southwest -> Northeast)
const THAILAND_BOUNDS: L.LatLngBoundsExpression = [
  [5.4, 97.2],
  [20.6, 105.8],
];

function getDistanceInMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const ZOOM_BREAKOUT_THRESHOLD = 18;

// ปรับรัศมีการรวมหมุดให้รองรับตั้งแต่ระดับประเทศ (Zoom 6) จนถึงระดับซอย (Zoom 17)
function getClusterConfigByZoom(zoom: number): {
  radiusMeters: number;
  mergeAllCategories: boolean;
} {
  if (zoom <= 7) return { radiusMeters: 120000, mergeAllCategories: true };
  if (zoom <= 9) return { radiusMeters: 45000, mergeAllCategories: true };
  if (zoom <= 11) return { radiusMeters: 15000, mergeAllCategories: true };
  if (zoom <= 13) return { radiusMeters: 4000, mergeAllCategories: true };
  if (zoom <= 15) return { radiusMeters: 650, mergeAllCategories: true };
  if (zoom === 16) return { radiusMeters: 280, mergeAllCategories: true };
  return { radiusMeters: 120, mergeAllCategories: false };
}

interface SpotCluster {
  category: string;
  pinName?: string;
  centerLat: number;
  centerLng: number;
  spots: SpotPinData[];
}

function getDominantAnimalInCluster(
  spots: SpotPinData[],
  animalPinMap?: Record<string, string>
): { category: string; pinName?: string } {
  const counts: Record<string, number> = {};
  const fallbackPins: Record<string, string> = {};

  spots.forEach((spot) => {
    const rawCats = Array.isArray(spot.category)
      ? spot.category
      : spot.category
      ? [spot.category]
      : [];
    const cats = rawCats.length > 0 ? rawCats : ["general"];

    cats.forEach((cat, idx) => {
      const normalized = cat.toLowerCase();
      counts[normalized] = (counts[normalized] || 0) + 1;
      if (idx === 0 && spot.pinName && !fallbackPins[normalized]) {
        fallbackPins[normalized] = spot.pinName;
      }
    });
  });

  let dominantCategory = "general";
  let maxCount = -1;

  Object.entries(counts).forEach(([cat, count]) => {
    if (count > maxCount) {
      maxCount = count;
      dominantCategory = cat;
    }
  });

  return {
    category: dominantCategory,
    pinName:
      animalPinMap?.[dominantCategory] ||
      fallbackPins[dominantCategory] ||
      spots[0]?.pinName,
  };
}

function clusterSpotsByDistance(
  spots: SpotPinData[],
  radiusMeters: number,
  mergeAllCategories: boolean,
  animalPinMap?: Record<string, string>
): SpotCluster[] {
  const clusters: SpotCluster[] = [];

  if (mergeAllCategories) {
    spots.forEach((spot) => {
      if (Number.isNaN(spot.lat) || Number.isNaN(spot.lng)) return;

      const matchingCluster = clusters.find(
        (c) =>
          getDistanceInMeters(c.centerLat, c.centerLng, spot.lat, spot.lng) <=
          radiusMeters
      );

      if (matchingCluster) {
        if (!matchingCluster.spots.some((s) => s.id === spot.id)) {
          matchingCluster.spots.push(spot);
        }
        matchingCluster.centerLat =
          matchingCluster.spots.reduce((sum, s) => sum + s.lat, 0) /
          matchingCluster.spots.length;
        matchingCluster.centerLng =
          matchingCluster.spots.reduce((sum, s) => sum + s.lng, 0) /
          matchingCluster.spots.length;

        const dominant = getDominantAnimalInCluster(
          matchingCluster.spots,
          animalPinMap
        );
        matchingCluster.category = dominant.category;
        matchingCluster.pinName = dominant.pinName;
      } else {
        const dominant = getDominantAnimalInCluster([spot], animalPinMap);
        clusters.push({
          category: dominant.category,
          pinName: dominant.pinName,
          centerLat: spot.lat,
          centerLng: spot.lng,
          spots: [spot],
        });
      }
    });

    return clusters;
  }

  const categoryMap: { [cat: string]: SpotPinData[] } = {};
  spots.forEach((spot) => {
    if (Number.isNaN(spot.lat) || Number.isNaN(spot.lng)) return;

    const rawCats = Array.isArray(spot.category)
      ? spot.category
      : spot.category
      ? [spot.category]
      : [];
    const cats = rawCats.length > 0 ? rawCats : ["general"];

    cats.forEach((cat) => {
      const normalized = cat.toLowerCase();
      if (!categoryMap[normalized]) categoryMap[normalized] = [];
      categoryMap[normalized].push(spot);
    });
  });

  Object.entries(categoryMap).forEach(([category, catSpots]) => {
    catSpots.forEach((spot) => {
      const matchingCluster = clusters.find(
        (c) =>
          c.category === category &&
          getDistanceInMeters(c.centerLat, c.centerLng, spot.lat, spot.lng) <=
            radiusMeters
      );

      if (matchingCluster) {
        if (!matchingCluster.spots.some((s) => s.id === spot.id)) {
          matchingCluster.spots.push(spot);
        }
        matchingCluster.centerLat =
          matchingCluster.spots.reduce((sum, s) => sum + s.lat, 0) /
          matchingCluster.spots.length;
        matchingCluster.centerLng =
          matchingCluster.spots.reduce((sum, s) => sum + s.lng, 0) /
          matchingCluster.spots.length;
      } else {
        clusters.push({
          category,
          pinName: animalPinMap?.[category] || spot.pinName,
          centerLat: spot.lat,
          centerLng: spot.lng,
          spots: [spot],
        });
      }
    });
  });

  return clusters;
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
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spotsLayerRef = useRef<L.LayerGroup | null>(null);
  const userLocationRef = useRef(userLocation);
  userLocationRef.current = userLocation;
  const onMapCenterChangeRef = useRef(onMapCenterChange);
  onMapCenterChangeRef.current = onMapCenterChange;

  const onRightClickRef = useRef(onRightClick);
  onRightClickRef.current = onRightClick;
  const onSelectSpotRef = useRef(onSelectSpot);
  onSelectSpotRef.current = onSelectSpot;
  const onSelectCategoryRef = useRef(onSelectCategory);
  onSelectCategoryRef.current = onSelectCategory;
  const spotsRef = useRef(spots);
  spotsRef.current = spots;
  const selectedSpotIdRef = useRef(selectedSpotId);
  selectedSpotIdRef.current = selectedSpotId;
  const animalPinMapRef = useRef(animalPinMap);
  animalPinMapRef.current = animalPinMap;

  const lastRenderedZoomRef = useRef<number | null>(null);
  const updateMarkersRef = useRef<((force?: boolean) => void) | null>(null);

  const updateMarkers = (force = false) => {
    if (!mapRef.current || !spotsLayerRef.current) return;

    const currentZoom = Math.round(mapRef.current.getZoom());
    const isZoomedIn = currentZoom >= ZOOM_BREAKOUT_THRESHOLD;

    if (!force && lastRenderedZoomRef.current === currentZoom) return;
    lastRenderedZoomRef.current = currentZoom;

    spotsLayerRef.current.clearLayers();
    const currentSpots = spotsRef.current;

    if (!isZoomedIn) {
      const { radiusMeters, mergeAllCategories } =
        getClusterConfigByZoom(currentZoom);

      const clusters = clusterSpotsByDistance(
        currentSpots,
        radiusMeters,
        mergeAllCategories,
        animalPinMapRef.current
      );

      clusters.forEach((cluster) => {
        if (Number.isNaN(cluster.centerLat) || Number.isNaN(cluster.centerLng))
          return;

        const count = cluster.spots.length;
        const iconCode = cluster.pinName || "ph:question";

        const isLargeCluster = mergeAllCategories && count > 2;
        const pinSizeClass = isLargeCluster ? "size-13" : "size-11";
        const iconSize = isLargeCluster ? 26 : 24;
        const anchorOffset = isLargeCluster ? 26 : 22;

        const isClusterActive =
          count === 1 && cluster.spots[0]?.id === selectedSpotIdRef.current;

        const categoryIcon = L.divIcon({
          className: `category-cluster-pin spot-pin-marker ${
            isClusterActive ? "is-active" : ""
          }`,
          html: `
            <div class="relative ${pinSizeClass} rounded-full bg-accent shadow-md flex items-center justify-center cursor-pointer text-secondary border-2 border-white">
              <iconify-icon icon="${iconCode}" width="${iconSize}" height="${iconSize}"></iconify-icon>
              ${
                count > 1
                  ? `<span class="absolute -top-1.5 -right-1.5 bg-secondary text-secondary-foreground text-[11px] font-bold min-w-[20px] h-[20px] px-1 rounded-full flex items-center justify-center shadow-md select-none">${count}</span>`
                  : ""
              }
            </div>
          `,
          iconSize: [anchorOffset * 2, anchorOffset * 2],
          iconAnchor: [anchorOffset, anchorOffset],
        });

        const marker = L.marker([cluster.centerLat, cluster.centerLng], {
          icon: categoryIcon,
          zIndexOffset: isClusterActive ? 2000 : count * 10,
        });

        marker.on("click", () => {
          const nextZoom =
            currentZoom <= 10
              ? currentZoom + 3
              : currentZoom <= 15
              ? 17
              : Math.min(currentZoom + 1, 18);

          mapRef.current?.flyTo([cluster.centerLat, cluster.centerLng], nextZoom, {
            duration: 0.7,
          });

          onSelectCategoryRef.current?.(cluster.category);
          if (cluster.spots.length === 1) {
            onSelectSpotRef.current?.(cluster.spots[0]);
          }
        });

        spotsLayerRef.current?.addLayer(marker);
      });
    } else {
      currentSpots.forEach((spot) => {
        if (Number.isNaN(spot.lat) || Number.isNaN(spot.lng)) return;

        const validPhotoUrl = spot.photoUrl || spot.images?.[0] || "";
        const fallbackPin =
          animalPinMapRef.current?.[spot.category?.[0]?.toLowerCase() || ""] ||
          spot.pinName;
        const fallbackIconCode = fallbackPin || "ph:question";
        const isActive = spot.id === selectedSpotIdRef.current;

        const photoPinIcon = L.divIcon({
          className: `photo-spot-pin spot-pin-marker ${
            isActive ? "is-active" : ""
          }`,
          html: validPhotoUrl
            ? `
              <div style="width: 48px; height: 48px; border-radius: 12px; overflow: hidden; border: 2.5px solid white; spot-pin-marker; is-active; box-shadow: 0 4px 12px rgba(74, 107, 93, 0.28); cursor: pointer; background: white;">
                <img src="${validPhotoUrl}" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
              </div>
            `
            : `
              <div class="size-11 rounded-full bg-accent shadow-md flex items-center justify-center cursor-pointer text-secondary">
                <iconify-icon icon="${fallbackIconCode}" width="24" height="24"></iconify-icon>
              </div>
            `,
          iconSize: [48, 48],
          iconAnchor: [24, 24],
        });

        const marker = L.marker([spot.lat, spot.lng], {
          icon: photoPinIcon,
          zIndexOffset: isActive ? 2000 : 0,
        });

        marker.on("click", () => {
          onSelectSpotRef.current?.(spot);
        });

        spotsLayerRef.current?.addLayer(marker);
      });
    }
  };
  updateMarkersRef.current = updateMarkers;

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
    updateMarkersRef.current?.(true);
  }, [spots, animalPinMap, selectedSpotId]);

  useEffect(() => {
    if (!mapRef.current || !zoomTrigger) return;
    if (zoomTrigger.type === "in") {
      mapRef.current.zoomIn();
    } else if (zoomTrigger.type === "out") {
      mapRef.current.zoomOut();
    }
  }, [zoomTrigger]);

  // บินไปยังจุดที่ค้นหาได้ทั่วประเทศไทย
  useEffect(() => {
    if (!mapRef.current || !flyToTarget) return;

    const { lat, lng, name } = flyToTarget;

    mapRef.current.flyTo([lat, lng], 17, {
      duration: 1.0,
    });

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    }

    if (name) {
      markerRef.current.bindPopup(name).openPopup();
    }
  }, [flyToTarget]);

  const renderUserMarker = (map: L.Map, loc: { lat: number; lng: number }) => {
    map.flyTo([loc.lat, loc.lng], Math.max(map.getZoom(), 16), { duration: 0.9 });
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([loc.lat, loc.lng]);
      return;
    }
    const icon = L.divIcon({
      className: "",
      html: `<div class="relative flex items-center justify-center w-6 h-6"><span class="user-location-ring absolute inset-0 rounded-full bg-blue-500/40"></span><span class="relative w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow-md"></span></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    userMarkerRef.current = L.marker([loc.lat, loc.lng], { icon, zIndexOffset: 1500 })
      .bindTooltip("You are here", { direction: "top", offset: [0, -8] })
      .addTo(map);
  };

  useEffect(() => {
    if (!mapRef.current || !userLocation) return;
    renderUserMarker(mapRef.current, userLocation);
  }, [userLocation]);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: pinCenter,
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

    const spotsLayer = L.layerGroup().addTo(map);
    spotsLayerRef.current = spotsLayer;
    mapRef.current = map;

    updateMarkers(true);
    if (userLocationRef.current) renderUserMarker(map, userLocationRef.current);

    const onZoomEnd = () => updateMarkers();
    const onMoveEnd = () => {
      const c = map.getCenter();
      onMapCenterChangeRef.current?.({ lat: c.lat, lng: c.lng });
    };
    map.on("zoomend", onZoomEnd);
    map.on("moveend", onMoveEnd);

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    // ดับเบิ้ลคลิกปักหมุดได้ทั่วประเทศไทย
    map.on("dblclick", async (e) => {
      const lat = e.latlng.lat;
      const lng = e.latlng.lng;

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng]).addTo(map);
      }

      const address = await getAddressFromLatLon(lat, lng);
      onRightClickRef.current(lat, lng, address);
    });

    return () => {
      clearTimeout(timer);
      map.off("zoomend", onZoomEnd);
      map.off("moveend", onMoveEnd);
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const getAddressFromLatLon = async (
    lat: number,
    lon: number
  ): Promise<string> => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "AnimalSpottingApp/1.0" },
      });
      const data = await res.json();
      return data.display_name || "No address found at this location";
    } catch (err) {
      console.error(err);
      return "Failed to retrieve address";
    }
  };

  return (
    <div
      ref={containerRef}
      id="map"
      className="w-full h-full absolute inset-0 z-10"
    />
  );
}