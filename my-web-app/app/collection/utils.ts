import type { SpotPinData } from "@/components/MapComponent";
import type { AnimalItem } from "@/components/spotModal/SpotModal";

export type CollectionProfile = {
  username: string;
  email: string;
  avatar: string;
};

export type CollectionSpotResponse = {
  spotId: number;
  title: string;
  description: string | null;
  address: string;
  latitude: string | number;
  longitude: string | number;
  date?: string;
  createdAt?: string;
  animals?: AnimalItem[];
  photos: { photoId: number; photoUrl: string }[];
};

export type UpdateSpotPayload = {
  address: string;
  title: string;
  description: string;
  date: Date;
  animals: AnimalItem[];
  images: File[];
  existingImageUrls?: string[];
};

export function toCollectionSpot(
  spot: CollectionSpotResponse,
  profile: CollectionProfile,
): SpotPinData {
  const lat = Number(spot.latitude);
  const lng = Number(spot.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error("Invalid spot coordinates");
  }

  const images = [...spot.photos]
    .sort((a, b) => a.photoId - b.photoId)
    .map((photo) => photo.photoUrl)
    .filter((url) => url.trim().length > 0);

  const animals = spot.animals ?? [];

  return {
    id: String(spot.spotId),
    title: spot.title,
    description: spot.description ?? "",
    address: spot.address,
    author: { name: profile.username, avatar: profile.avatar },
    images,
    photoUrl: images[0] || "",
    category: animals.map((a) => a.name.toLowerCase()),
    animals,
    date: spot.date,
    createdAt: spot.createdAt,
    lat,
    lng,
  };
}
