"use client";

import { useState, useEffect } from "react";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import {
  X,
  ChevronDown,
  MapPin,
  Navigation,
  Clock,
  Bookmark,
} from "lucide-react";
import axiosInstance from "@/utils/axiosInstance";
import AnimalIcon from "@/components/spotModal/AnimalIcon";
import { formatUploadDateTime } from "@/utils/formatDate";

export interface SpotCardData {
  id?: string | number;
  title: string;
  address?: string;
  description: string;
  category: string | string[];
  pinName?: string;
  images: string[];
  lat?: number;
  lng?: number;
  createdAt?: string;
  date?: string;
  isBookmarked?: boolean;
  author: {
    userId?: string | number;
    name: string;
    avatar?: string;
  };
}

interface SpotCardProps {
  data: SpotCardData;
  currentUserId?: string | number | null;
  animalPinMap?: Record<string, string>;
  onClose?: () => void;
  onPhotoClick?: (imgUrl: string, index: number) => void;
  activePhotoIndex?: number;
  onBookmarkChange?: (spotId: string | number, isBookmarked: boolean) => void;
}

function toTitleCase(text: string): string {
  return text.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function SpotCard({
  data,
  currentUserId,
  animalPinMap,
  onClose,
  onPhotoClick,
  activePhotoIndex,
  onBookmarkChange,
}: SpotCardProps) {
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(Boolean(data?.isBookmarked));
  const [isTogglingBookmark, setIsTogglingBookmark] = useState(false);
  const [uploadTime, setUploadTime] = useState<{
    label: string;
    full: string;
  } | null>(null);

  useEffect(() => {
    setAvatarError(false);
    setShowAllPhotos(false);
    setShowAllCategories(false);
    setIsBookmarked(Boolean(data?.isBookmarked));
  }, [data?.id, data?.author?.avatar, data?.isBookmarked]);

  useEffect(() => {
    setUploadTime(formatUploadDateTime(data?.createdAt || data?.date));
  }, [data?.createdAt, data?.date]);

  if (!data) return null;

  // เช็กว่าเป็นโพสต์ของตัวเองหรือไม่ (ถ้าใช่ จะไม่แสดงปุ่ม Bookmark)
  const isOwnSpot =
    currentUserId !== undefined &&
    currentUserId !== null &&
    data.author?.userId !== undefined &&
    data.author?.userId !== null &&
    String(currentUserId) === String(data.author.userId);

  async function handleToggleBookmark() {
    if (!data.id || isTogglingBookmark || isOwnSpot) return;

    const prevState = isBookmarked;
    const nextState = !prevState;

    // Optimistic UI: สลับสีทันที
    setIsBookmarked(nextState);
    setIsTogglingBookmark(true);

    try {
      const res = await axiosInstance.post(
        `/api/spots/${data.id}/bookmark`,
        {},
        { withCredentials: true }
      );
      const serverState = Boolean(res.data?.isBookmarked);
      setIsBookmarked(serverState);
      onBookmarkChange?.(data.id, serverState);
      toast.success(serverState ? "Saved to bookmarks" : "Removed from saved");
    } catch (error) {
      // คืนค่าเดิมถ้า API พัง
      setIsBookmarked(prevState);
      if (isAxiosError(error) && error.response?.status === 401) {
        toast.error("Please log in to save spots");
      } else {
        toast.error("Failed to update bookmark");
      }
    } finally {
      setIsTogglingBookmark(false);
    }
  }

  const images = data.images || [];
  const isSinglePhoto = images.length === 1;
  const hasMoreThanTwo = images.length > 2;
  const displayedImages = showAllPhotos ? images : images.slice(0, 2);

  const categories = Array.isArray(data.category)
    ? data.category
    : data.category
    ? [data.category]
    : [];
  const displayedCategories = showAllCategories
    ? categories
    : categories.slice(0, 3);

  const hasCoords =
    typeof data.lat === "number" &&
    typeof data.lng === "number" &&
    !Number.isNaN(data.lat) &&
    !Number.isNaN(data.lng);

  return (
    <div className="w-[430px] max-w-full max-h-[calc(100vh-112px)] bg-card rounded-3xl ui-surface border border-border/70 p-6 flex flex-col gap-3.5 text-foreground overflow-hidden">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3 shrink-0">
        <h2 className="text-xl font-bold tracking-tight text-foreground leading-snug line-clamp-2">
          {data.title}
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1.5 -mr-1.5 -mt-1 rounded-full hover:bg-muted shrink-0 cursor-pointer"
            aria-label="Close card"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      {/* Author + Upload Time (Left) + Bookmark & Maps Actions (Right) */}
      <div className="w-full pt-3 border-t border-border/50 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-full bg-accent text-secondary flex items-center justify-center text-sm font-semibold border border-border/60 shrink-0 overflow-hidden uppercase">
            {data.author?.avatar && !avatarError ? (
              <img
                src={data.author.avatar}
                alt={data.author.name || "author"}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
                onError={() => setAvatarError(true)}
              />
            ) : (
              (data.author?.name?.charAt(0) || "A").toUpperCase()
            )}
          </div>
          <div className="flex flex-col min-w-0 leading-tight">
            <span className="text-sm font-semibold text-foreground truncate">
              {data.author?.name || "Spotter"}
            </span>
            {uploadTime && (
              <span
                className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground truncate mt-0.5"
                title={`Uploaded: ${uploadTime.full}`}
              >
                <Clock className="size-3 shrink-0" />
                <span>{uploadTime.label}</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {data.id !== undefined && !isOwnSpot && (
            <button
              type="button"
              onClick={handleToggleBookmark}
              disabled={isTogglingBookmark}
              aria-label={isBookmarked ? "Remove bookmark" : "Save spot"}
              title={isBookmarked ? "Saved" : "Save spot"}
              className={`inline-flex items-center justify-center size-8 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                isBookmarked
                  ? "bg-primary/10 text-primary hover:bg-primary/15"
                  : "bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Bookmark
                className={`size-4 transition-transform active:scale-90 ${
                  isBookmarked ? "fill-primary text-primary" : ""
                }`}
              />
            </button>
          )}

          {hasCoords && (
            <a
              href={`https://www.google.com/maps?q=${data.lat},${data.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-muted/80 hover:bg-muted text-foreground text-xs font-medium shrink-0 transition-colors"
              title="Open in Google Maps"
            >
              <Navigation className="size-3.5 text-primary" />
              <span>Maps</span>
            </a>
          )}
        </div>
      </div>

      {/* Animal Badges */}
      {categories.length > 0 && (
        <div className="flex items-center justify-start gap-2 flex-wrap shrink-0">
          {displayedCategories.map((animalName) => {
            const key = animalName.trim().toLowerCase();
            const pin =
              animalPinMap?.[key] || data.pinName || "ph:paw-print-fill";
            return (
              <span
                key={animalName}
                title={animalName}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/80 text-accent-foreground text-xs font-medium"
              >
                <AnimalIcon pinName={pin} className="size-4 shrink-0" />
                <span className="truncate max-w-[120px]">
                  {toTitleCase(animalName)}
                </span>
              </span>
            );
          })}

          {categories.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllCategories((prev) => !prev)}
              title={
                showAllCategories
                  ? "Show less"
                  : categories.slice(3).join(", ")
              }
              className="inline-flex items-center px-2.5 py-1 rounded-full bg-muted hover:bg-muted/80 text-muted-foreground text-xs font-medium shrink-0 cursor-pointer transition-colors"
            >
              {showAllCategories ? "Less" : `+${categories.length - 3}`}
            </button>
          )}
        </div>
      )}

      {/* Location */}
      {data.address && (
        <div
          className="flex items-center gap-2 text-sm font-normal text-muted-foreground min-w-0 shrink-0"
          title={data.address}
        >
          <MapPin className="size-4 shrink-0 text-primary/90" />
          <span className="truncate">{data.address}</span>
        </div>
      )}

      {/* Scrollable Content Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3.5 pr-1 min-h-0">
        {data.description && (
          <p className="text-[15px] font-normal text-foreground/85 leading-relaxed shrink-0">
            {data.description}
          </p>
        )}

        {images.length > 0 && (
          <div
            className={
              isSinglePhoto ? "w-full pt-0.5" : "grid grid-cols-2 gap-3 pt-0.5"
            }
          >
            {displayedImages.map((imgUrl, idx) => {
              const isSecondAndCollapsed =
                !showAllPhotos && hasMoreThanTwo && idx === 1;
              const remainingCount = images.length - 2;
              const isSelected = activePhotoIndex === idx;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (isSecondAndCollapsed) {
                      setShowAllPhotos(true);
                    } else {
                      onPhotoClick?.(imgUrl, idx);
                    }
                  }}
                  className={`${
                    isSinglePhoto ? "w-full max-h-[360px]" : "aspect-[4/5]"
                  } rounded-2xl overflow-hidden bg-muted border border-border/50 relative group cursor-pointer transition-all ${
                    isSelected ? "ring-2 ring-primary/50 ring-offset-2" : ""
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${data.title} - ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className={`w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03] ${
                      isSinglePhoto ? "h-auto max-h-[360px]" : "h-full"
                    }`}
                  />

                  {isSecondAndCollapsed && (
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px] flex flex-col items-center justify-center text-white font-medium transition-opacity group-hover:bg-black/60">
                      <span className="text-lg font-bold">
                        +{remainingCount}
                      </span>
                      <span className="text-xs">More</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* View all / Show less button */}
      {hasMoreThanTwo && (
        <button
          type="button"
          onClick={() => setShowAllPhotos((prev) => !prev)}
          className="w-full py-2.5 rounded-full bg-muted/80 hover:bg-muted text-foreground text-sm font-medium flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
        >
          <span>
            {showAllPhotos ? "Show less" : `View all ${images.length} photos`}
          </span>
          <ChevronDown
            className={`size-4 transition-transform duration-200 ${
              showAllPhotos ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </div>
  );
}