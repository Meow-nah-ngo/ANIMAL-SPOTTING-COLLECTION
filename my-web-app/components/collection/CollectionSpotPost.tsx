"use client";

import { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ImageOff,
  MapPin,
  Navigation,
  Pencil,
  Trash2,
  User,
} from "lucide-react";
import type { SpotPinData } from "@/components/MapComponent";
import AnimalIcon from "@/components/spotModal/AnimalIcon";
import { formatUploadDateTime } from "@/utils/formatDate";

interface CollectionSpotPostProps {
  spot: SpotPinData;
  animalPinMap?: Record<string, string>;
  onEdit: (spot: SpotPinData) => void;
  onDelete: (spot: SpotPinData) => void;
  onPhotoClick?: (imgUrl: string, index: number) => void;
}

function toTitleCase(text: string): string {
  return text.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function CollectionSpotPost({
  spot,
  animalPinMap,
  onEdit,
  onDelete,
  onPhotoClick,
}: CollectionSpotPostProps) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [uploadTime, setUploadTime] = useState<{
    label: string;
    full: string;
  } | null>(null);

  useEffect(() => {
    setUploadTime(formatUploadDateTime(spot.createdAt || spot.date));
  }, [spot.createdAt, spot.date]);

  const photos = spot.images;
  const safePhotoIndex = photoIndex < photos.length ? photoIndex : 0;

  const categories = Array.isArray(spot.category)
    ? spot.category
    : spot.category
      ? [spot.category]
      : [];
  const displayedCategories = showAllCategories
    ? categories
    : categories.slice(0, 4);

  function changePhoto(direction: number) {
    setPhotoIndex(
      (current) => (current + direction + photos.length) % photos.length,
    );
  }

  return (
    <article
      id={`collection-post-${spot.id}`}
      aria-labelledby={`collection-post-title-${spot.id}`}
      tabIndex={-1}
      className="space-y-3 focus:outline-none"
    >
      <header className="flex items-center gap-4 sm:gap-6">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E0ECDD] text-[#526E4E] sm:size-12"
        >
          {spot.author.avatar ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={spot.author.avatar}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <User className="size-5 sm:size-6" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-base font-semibold sm:text-lg">
              {spot.author.name}
            </p>
            {uploadTime && (
              <span
                className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-500"
                title={`Uploaded: ${uploadTime.full}`}
              >
                <Clock className="size-3" aria-hidden="true" />
                <span>{uploadTime.label}</span>
              </span>
            )}
          </div>
          <h2
            id={`collection-post-title-${spot.id}`}
            className="break-words text-sm font-medium text-slate-700"
          >
            {spot.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(spot)}
            aria-label={`Edit ${spot.title}`}
            className="grid size-10 cursor-pointer place-items-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(spot)}
            aria-label={`Delete ${spot.title}`}
            className="grid size-10 cursor-pointer place-items-center rounded-full text-slate-600 hover:bg-red-50 hover:text-[#AE3C32]"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </header>

      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {displayedCategories.map((animalName) => {
            const key = animalName.trim().toLowerCase();
            const pin =
              animalPinMap?.[key] || spot.pinName || "ph:paw-print-fill";
            return (
              <span
                key={animalName}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E4ECE2] px-2.5 py-1 text-xs font-medium text-[#18251B]"
              >
                <AnimalIcon pinName={pin} className="size-3.5 shrink-0" />
                <span>{toTitleCase(animalName)}</span>
              </span>
            );
          })}
          {categories.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllCategories((prev) => !prev)}
              className="inline-flex cursor-pointer items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
            >
              {showAllCategories ? "Less" : `+${categories.length - 4}`}
            </button>
          )}
        </div>
      )}

      <div className="relative overflow-hidden rounded-md bg-slate-100">
        {photos.length > 0 ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={photos[safePhotoIndex]}
            alt={`${spot.title}, photo ${safePhotoIndex + 1}`}
            loading="lazy"
            onClick={() => onPhotoClick?.(photos[safePhotoIndex], safePhotoIndex)}
            className="block aspect-square w-full cursor-pointer object-contain"
          />
        ) : (
          <div className="grid aspect-square w-full place-items-center text-slate-400">
            <ImageOff className="size-12" aria-hidden="true" />
            <span className="sr-only">No photos</span>
          </div>
        )}
        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => changePhoto(-1)}
              className="absolute top-1/2 left-2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/65 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => changePhoto(1)}
              className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/65 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <p
              aria-live="polite"
              className="absolute right-2 bottom-2 rounded bg-black/65 px-2 py-1 text-xs text-white"
            >
              {safePhotoIndex + 1} / {photos.length}
            </p>
          </>
        )}
      </div>

      {spot.description && (
        <p className="text-sm leading-relaxed sm:text-base">{spot.description}</p>
      )}

      <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
        <p className="flex min-w-0 items-center gap-2">
          <MapPin className="size-4 shrink-0 text-[#AE3C32]" aria-hidden="true" />
          <span className="truncate">
            {spot.address || "KMUTT"} · {spot.lat.toFixed(6)},{" "}
            {spot.lng.toFixed(6)}
          </span>
        </p>
        <a
          href={`https://www.google.com/maps?q=${spot.lat},${spot.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200"
          title="Open in Google Maps"
        >
          <Navigation className="size-3 text-[#AE3C32]" />
          <span>Maps</span>
        </a>
      </div>
    </article>
  );
}
