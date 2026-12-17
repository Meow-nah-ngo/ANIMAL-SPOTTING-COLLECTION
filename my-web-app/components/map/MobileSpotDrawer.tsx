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
  half: 75,
  full: 100,
} as const;

type SnapLevel = keyof typeof SNAP_POINTS;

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

    if (finalHeight < 9) {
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

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 md:hidden pointer-events-none">
      <div
        style={{ height: `${currentHeightDvh}dvh` }}
        className={`pointer-events-auto bg-card border-t border-border shadow-2xl flex flex-col p-4 pb-6 gap-2.5 text-foreground ${
          currentHeightDvh >= 99 ? "rounded-t-none" : "rounded-t-3xl"
        } ${
          dragHeight === null
            ? "transition-[height] duration-250 ease-out"
            : ""
        }`}
      >
        {/* Drag Area */}
        <div
          className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing -mx-4 -mt-4 px-4 pt-3 pb-1"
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
            className="w-full flex justify-center py-1 mb-1 cursor-pointer"
          >
            <span className="w-10 h-1 bg-muted-foreground/30 rounded-full block" />
          </button>

          {/* Header: Title + Close */}
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-bold tracking-tight text-foreground leading-snug line-clamp-1">
              {spot.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="text-muted-foreground hover:text-foreground p-1 -mr-1 -mt-0.5 rounded-full hover:bg-muted shrink-0 cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Content (ซ่อนตอน peek จะได้ไม่ล้นขอบ) */}
        {snapLevel !== "peek" && (
          <>
            {/* Row A: Author + Upload Date/Time + Maps */}
            <div className="w-full pt-2 border-t border-border/60 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="size-7 rounded-full bg-accent text-secondary flex items-center justify-center text-xs font-semibold border border-border/80 shrink-0 overflow-hidden uppercase">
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
                <div className="flex flex-col min-w-0 leading-tight">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {spot.author?.name || "Spotter"}
                  </span>
                  {uploadTime && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] text-muted-foreground truncate mt-0.5"
                      title={`Uploaded: ${uploadTime.full}`}
                    >
                      <Clock className="size-2.5 shrink-0" />
                      <span>{uploadTime.label}</span>
                    </span>
                  )}
                </div>
              </div>

              {hasCoords && (
                <a
                  href={`https://www.google.com/maps?q=${spot.lat},${spot.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted hover:bg-muted/80 text-foreground text-[11px] font-semibold shrink-0"
                  title="Open in Google Maps"
                >
                  <Navigation className="size-3 text-primary" />
                  <span>Maps</span>
                </a>
              )}
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3 pr-0.5 min-h-0">
              {/* Row B: Animal Badges */}
              {categories.length > 0 && (
                <div className="flex items-center justify-start gap-1.5 flex-wrap shrink-0">
                  {displayedCategories.map((animalName) => {
                    const key = animalName.trim().toLowerCase();
                    const pin =
                      animalPinMap?.[key] || spot.pinName || "ph:paw-print-fill";
                    return (
                      <span
                        key={animalName}
                        title={animalName}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent text-accent-foreground text-[11px] font-semibold uppercase tracking-wide"
                      >
                        <AnimalIcon pinName={pin} className="size-3.5 shrink-0" />
                        <span className="truncate max-w-[95px]">
                          {animalName}
                        </span>
                      </span>
                    );
                  })}

                  {categories.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((prev) => !prev)}
                      className="inline-flex items-center px-2 py-0.5 rounded-full bg-muted hover:bg-muted/80 text-muted-foreground text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      {showAllCategories ? "Less" : `+${categories.length - 3}`}
                    </button>
                  )}
                </div>
              )}

              {/* Row C: Address */}
              {spot.address && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0 shrink-0">
                  <MapPin className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{spot.address}</span>
                </div>
              )}

              {spot.description && (
                <p className="text-sm font-medium text-muted-foreground leading-relaxed shrink-0">
                  {spot.description}
                </p>
              )}

              {images.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 pt-0.5">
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
                        className="aspect-[3/4] rounded-2xl overflow-hidden bg-muted relative group cursor-pointer shadow-sm"
                      >
                        <img
                          src={imgUrl}
                          alt={`${spot.title} - ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />

                        {isSecondAndCollapsed && (
                          <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white font-semibold">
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
                  className="w-full py-2.5 rounded-full bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>
                    {showAllPhotos
                      ? "Show less"
                      : `View all ${images.length} photos`}
                  </span>
                  <ChevronDown
                    className={`size-4 ${showAllPhotos ? "rotate-180" : ""}`}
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