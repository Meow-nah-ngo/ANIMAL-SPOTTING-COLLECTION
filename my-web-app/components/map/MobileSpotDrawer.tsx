"use client";

import { useState, useEffect, useRef } from "react";
import { X, ChevronDown, MapPin, Navigation, Clock } from "lucide-react";
import AnimalIcon from "@/components/spotModal/AnimalIcon";
import { SpotPinData } from "@/components/MapComponent";
import { formatUploadDateTime } from "@/utils/formatDate";

interface MobileSpotDrawerProps {
  spot: SpotPinData | null;
  category?: string | null;
  animalPinMap?: Record<string, string>;
  isOpen: boolean;
  onClose: () => void;
  onPhotoClick?: (imgUrl: string, index: number) => void;
}

const SNAP_POINTS = {
  peek: 20,
  half: 68,
  full: 96,
} as const;

type SnapLevel = keyof typeof SNAP_POINTS;

function toTitleCase(text: string): string {
  return text.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function MobileSpotDrawer({
  spot,
  animalPinMap,
  isOpen,
  onClose,
  onPhotoClick,
}: MobileSpotDrawerProps) {
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [uploadTime, setUploadTime] = useState<{
    label: string;
    full: string;
  } | null>(null);

  const [snapLevel, setSnapLevel] = useState<SnapLevel>("half");
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const dragStartY = useRef<number | null>(null);
  const dragStartHeight = useRef<number>(SNAP_POINTS.half);

  useEffect(() => {
    setAvatarError(false);
    setShowAllPhotos(false);
    setShowAllCategories(false);
    if (isOpen) {
      setSnapLevel("half");
      setDragHeight(null);
    }
  }, [spot?.id, spot?.author?.avatar, isOpen]);

  useEffect(() => {
    setUploadTime(formatUploadDateTime(spot?.createdAt || spot?.date));
  }, [spot?.createdAt, spot?.date]);

  if (!isOpen || !spot) return null;

  const currentHeightDvh = dragHeight ?? SNAP_POINTS[snapLevel];

  const handleDragStart = (clientY: number) => {
    dragStartY.current = clientY;
    dragStartHeight.current = SNAP_POINTS[snapLevel];
  };

  const handleDragMove = (clientY: number) => {
    if (dragStartY.current === null) return;
    const deltaY = dragStartY.current - clientY;
    const deltaDvh = (deltaY / window.innerHeight) * 100;
    const nextHeight = Math.min(
      100,
      Math.max(8, dragStartHeight.current + deltaDvh)
    );
    setDragHeight(nextHeight);
  };

  const handleDragEnd = () => {
    if (dragStartY.current === null) return;
    const finalHeight = dragHeight ?? SNAP_POINTS[snapLevel];
    dragStartY.current = null;
    setDragHeight(null);

    if (finalHeight < 12) {
      onClose();
      return;
    }

    const candidates: { level: SnapLevel; value: number }[] = [
      { level: "peek", value: SNAP_POINTS.peek },
      { level: "half", value: SNAP_POINTS.half },
      { level: "full", value: SNAP_POINTS.full },
    ];

    const closest = candidates.reduce((prev, curr) =>
      Math.abs(curr.value - finalHeight) < Math.abs(prev.value - finalHeight)
        ? curr
        : prev
    );

    setSnapLevel(closest.level);
  };

  const cycleSnapLevel = () => {
    setSnapLevel((prev) =>
      prev === "peek" ? "half" : prev === "half" ? "full" : "peek"
    );
  };

  const images = spot.images || [];
  const isSinglePhoto = images.length === 1;
  const hasMoreThanTwo = images.length > 2;
  const displayedImages = showAllPhotos ? images : images.slice(0, 2);
  const categories = Array.isArray(spot.category)
    ? spot.category
    : spot.category
    ? [spot.category]
    : [];
  const displayedCategories = showAllCategories
    ? categories
    : categories.slice(0, 3);

  const hasCoords =
    typeof spot.lat === "number" &&
    typeof spot.lng === "number" &&
    !Number.isNaN(spot.lat) &&
    !Number.isNaN(spot.lng);

  const snapHeightClass =
    snapLevel === "peek"
      ? "h-[20dvh] min-h-[112px]"
      : snapLevel === "full"
      ? "h-[96dvh] max-h-dvh"
      : "h-[68dvh] max-h-[600px]";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center md:hidden">
      <div
        style={dragHeight !== null ? { height: `${dragHeight}dvh` } : undefined}
        className={`pointer-events-auto flex w-full max-w-lg flex-col gap-2.5 border-t border-border/70 bg-card px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-lg sm:border-x sm:px-5 ${
          dragHeight === null ? snapHeightClass : ""
        } ${
          currentHeightDvh >= 98 ? "rounded-t-none" : "rounded-t-3xl"
        } ${
          dragHeight === null
            ? "transition-[height] duration-300 ease-out"
            : ""
        }`}
      >
        {/* Drag Area */}
        <div
          className="-mx-4 -mt-2 shrink-0 cursor-grab touch-none select-none px-4 pt-2 pb-1 active:cursor-grabbing sm:-mx-5 sm:px-5"
          onTouchStart={(e) => handleDragStart(e.touches[0].clientY)}
          onTouchMove={(e) => handleDragMove(e.touches[0].clientY)}
          onTouchEnd={handleDragEnd}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse") {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              handleDragStart(e.clientY);
            }
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") handleDragMove(e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === "mouse") handleDragEnd();
          }}
        >
          {/* Handle bar */}
          <button
            type="button"
            onClick={cycleSnapLevel}
            aria-label="Toggle drawer height"
            className="mb-1 flex w-full cursor-pointer justify-center py-1"
          >
            <span className="block h-1 w-10 rounded-full bg-muted-foreground/30" />
          </button>

          {/* Header: Title + Close */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold leading-snug tracking-tight text-foreground sm:text-base">
              {spot.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="-mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Close drawer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        {snapLevel !== "peek" && (
          <>
            {/* Row A: Author + Upload Date/Time + Maps */}
            <div className="flex w-full shrink-0 items-center justify-between gap-2 border-t border-border/50 pt-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-accent text-xs font-semibold uppercase text-secondary">
                  {spot.author?.avatar && !avatarError ? (
                    <img
                      src={spot.author.avatar}
                      alt={spot.author.name || "author"}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    (spot.author?.name?.charAt(0) || "A").toUpperCase()
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-xs font-semibold text-foreground sm:text-sm">
                    {spot.author?.name || "Spotter"}
                  </span>
                  {uploadTime && (
                    <span
                      className="mt-0.5 inline-flex items-center gap-1 truncate text-[10px] text-muted-foreground sm:text-[11px]"
                      title={`Uploaded: ${uploadTime.full}`}
                    >
                      <Clock className="size-2.5 shrink-0" />
                      <span className="truncate">{uploadTime.label}</span>
                    </span>
                  )}
                </div>
              </div>

              {hasCoords && (
                <a
                  href={`https://www.google.com/maps?q=${spot.lat},${spot.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted/80 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  title="Open in Google Maps"
                >
                  <Navigation className="size-3.5 text-primary" />
                  <span>Maps</span>
                </a>
              )}
            </div>

            {/* Scrollable Content */}
            <div className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain pr-0.5 pb-1 sm:gap-3">
              {/* Row B: Animal Badges */}
              {categories.length > 0 && (
                <div className="flex shrink-0 flex-wrap items-center justify-start gap-1.5">
                  {displayedCategories.map((animalName) => {
                    const key = animalName.trim().toLowerCase();
                    const pin =
                      animalPinMap?.[key] || spot.pinName || "ph:paw-print-fill";
                    return (
                      <span
                        key={animalName}
                        title={animalName}
                        className="inline-flex items-center gap-1 rounded-full bg-accent/80 px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground"
                      >
                        <AnimalIcon pinName={pin} className="size-3.5 shrink-0" />
                        <span className="max-w-[110px] truncate sm:max-w-[140px]">
                          {toTitleCase(animalName)}
                        </span>
                      </span>
                    );
                  })}

                  {categories.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((prev) => !prev)}
                      className="inline-flex shrink-0 cursor-pointer items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-muted/80"
                    >
                      {showAllCategories ? "Less" : `+${categories.length - 3}`}
                    </button>
                  )}
                </div>
              )}

              {/* Row C: Address */}
              {spot.address && (
                <div className="flex min-w-0 shrink-0 items-start gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary/90" />
                  <span className="line-clamp-2 break-words">{spot.address}</span>
                </div>
              )}

              {spot.description && (
                <p className="shrink-0 break-words text-xs font-normal leading-relaxed text-foreground/85 sm:text-sm">
                  {spot.description}
                </p>
              )}

              {images.length > 0 && (
                <div
                  className={
                    isSinglePhoto
                      ? "w-full pt-0.5"
                      : "grid grid-cols-2 gap-2 pt-0.5 sm:gap-2.5"
                  }
                >
                  {displayedImages.map((imgUrl, idx) => {
                    const isSecondAndCollapsed =
                      !showAllPhotos && hasMoreThanTwo && idx === 1;
                    const remainingCount = images.length - 2;

                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          if (isSecondAndCollapsed) {
                            setShowAllPhotos(true);
                            setSnapLevel("full");
                          } else {
                            onPhotoClick?.(imgUrl, idx);
                          }
                        }}
                        className={`${
                          isSinglePhoto
                            ? "aspect-[4/3] max-h-[34dvh] w-full sm:max-h-[300px]"
                            : "aspect-square sm:aspect-[4/5]"
                        } group relative cursor-pointer overflow-hidden rounded-2xl border border-border/50 bg-muted`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${spot.title} - ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top"
                        />

                        {isSecondAndCollapsed && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 font-medium text-white backdrop-blur-[1px]">
                            <span className="text-base font-bold">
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

              {hasMoreThanTwo && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAllPhotos((prev) => {
                      const next = !prev;
                      if (next) setSnapLevel("full");
                      return next;
                    });
                  }}
                  className="flex w-full shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full bg-muted/80 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <span>
                    {showAllPhotos
                      ? "Show less"
                      : `View all ${images.length} photos`}
                  </span>
                  <ChevronDown
                    className={`size-4 transition-transform ${
                      showAllPhotos ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}