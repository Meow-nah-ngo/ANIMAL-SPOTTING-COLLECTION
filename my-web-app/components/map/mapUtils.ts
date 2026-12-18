import L from "leaflet";
import { AnimalItem } from "../spotModal/SpotModal";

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

export interface SpotCluster {
  category: string;
  pinName?: string;
  centerLat: number;
  centerLng: number;
  spots: SpotPinData[];
}

// จุดเริ่มต้น: มจธ. บางมด
export const DEFAULT_CENTER: [number, number] = [13.651028246362888, 100.49416681954621];

// ขอบเขตประเทศไทย (Southwest -> Northeast)
export const THAILAND_BOUNDS: L.LatLngBoundsExpression = [
  [5.4, 97.2],
  [20.6, 105.8],
];

export const ZOOM_BREAKOUT_THRESHOLD = 18;

export function getDistanceInMeters(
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

export function getClusterConfigByZoom(zoom: number): {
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

export function clusterSpotsByDistance(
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

  const categoryMap: Record<string, SpotPinData[]> = {};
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

export async function getAddressFromLatLon(
  lat: number,
  lon: number
): Promise<string> {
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
}