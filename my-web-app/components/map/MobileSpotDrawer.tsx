"use client";

import { useState, useRef, useEffect } from "react";
import { X, MapPin, Navigation } from "lucide-react";
import { SpotPinData } from "@/components/MapComponent";
import AnimalIcon from "@/components/spotModal/AnimalIcon";

interface MobileSpotDrawerProps {
  spot: (SpotPinData & {
    timeAgo?: string;
    author?: SpotPinData["author"] & { role?: string };
  }) | null;
  category?: string | null;
  animalPinMap?: Record<string, string>;
  isOpen: boolean;
  onClose: () => void;
  onPhotoClick?: (imgUrl: string, index?: number) => void;
}

export default function MobileSpotDrawer({
  spot,
  category,
  animalPinMap,
  isOpen,
  onClose,
  onPhotoClick,
}: MobileSpotDrawerProps) {
  const [expandState, setExpandState] = useState<"collapsed" | "peek" | "full">(
    "collapsed"
  );
  const [avatarError, setAvatarError] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setExpandState("collapsed");
      setAvatarError(false);
      setShowAllCategories(false);
    }
  }, [spot?.id, isOpen, spot?.author?.avatar]);

  const touchStartY = useRef<number | null>(null);
  const touchCurrentY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchCurrentY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = () => {
    if (touchStartY.current === null || touchCurrentY.current === null) return;
    const diff = touchStartY.current - touchCurrentY.current;
    const threshold = 35;

    if (diff > threshold) {
      setExpandState((prev) => {
        if (prev === "collapsed") return "peek";
        if (prev === "peek") return "full";
        return "full";
      });
    } else if (diff < -threshold) {
      setExpandState((prev) => {
        if (prev === "full") return "peek";
        if (prev === "peek") return "collapsed";
        onClose();
        return "collapsed";
      });
    }

    touchStartY.current = null;
    touchCurrentY.current = null;
  };

  const toggleExpand = () => {
    setExpandState((prev) => {
      if (prev === "collapsed") return "peek";
      if (prev === "peek") return "full";
      return "collapsed";
    });
  };

  if (!isOpen) return null;

  const title = spot ? spot.title : `${category || "Animal"} nearby`;
  const images = spot?.images || [];
  const categories = spot?.category
    ? Array.isArray(spot.category)
      ? spot.category
      : [spot.category]
    : category
    ? [category]
    : [];
  const displayedCategories = showAllCategories
    ? categories
    : categories.slice(0, 3);

  const hasCoords =
    typeof spot?.lat === "number" &&
    typeof spot?.lng === "number" &&
    !Number.isNaN(spot.lat) &&
    !Number.isNaN(spot.lng);

  return (
    <div
      className={`fixed left-0 right-0 z-40 bg-card rounded-t-3xl border-t border-border shadow-2xl transition-all duration-300 ease-out md:hidden flex flex-col bottom-[72px] overflow-hidden ${
        expandState === "collapsed"
          ? "h-[68px] px-5 pt-2 pb-3"
          : expandState === "peek"
          ? "h-[430px] px-5 pt-2 pb-4"
          : "h-[calc(100dvh-72px-32px)] px-5 pt-2 pb-4"
      }`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* 1. Drag handle pill at top */}
      <div
        onClick={toggleExpand}
        className="w-full flex justify-center py-1 cursor-pointer select-none shrink-0"
      >
        <div className="w-12 h-1 bg-muted-foreground/30 hover:bg-muted-foreground/50 rounded-full transition-colors" />
      </div>

      {/* 2. Header Row: Title + Close Button */}
      <div className="flex items-center justify-between gap-2 shrink-0 pt-0.5 pb-2">
        <div
          className="flex items-center gap-2 cursor-pointer flex-1 min-w-0"
          onClick={toggleExpand}
        >
          <h3 className="font-bold text-base text-foreground truncate">
            {title}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground p-1 rounded-full hover:bg-muted transition-colors cursor-pointer shrink-0"
          aria-label="Close"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* 3. Detailed content for "peek" and "full" states */}
      {expandState !== "collapsed" && (
        <div
          className={`flex-1 flex flex-col gap-2.5 min-h-0 ${
            expandState === "full"
              ? "overflow-y-auto custom-scrollbar pr-1 pb-4"
              : "overflow-hidden"
          }`}
        >
          {/* Row A: Author (Left) + Maps Action (Right) */}
          {(spot || hasCoords) && (
            <div className="w-full pt-2.5 border-t border-border/60 flex items-center justify-between gap-2 shrink-0">
              {spot ? (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="size-7 rounded-full bg-accent text-secondary flex items-center justify-center text-xs font-semibold border border-border/80 shrink-0 overflow-hidden uppercase">
                    {spot.author?.avatar && !avatarError ? (
                      <img
                        src={spot.author.avatar}
                        alt={spot.author.name || "author"}
                        className="size-full object-cover"
                        onError={() => setAvatarError(true)}
                      />
                    ) : (
                      (spot.author?.name?.charAt(0) || "A").toUpperCase()
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5 text-xs leading-tight">
                      <span className="font-semibold text-foreground truncate">
                        {spot.author?.name || "Spotter"}
                      </span>
                      {spot.timeAgo && (
                        <>
                          <span className="text-muted-foreground/60">•</span>
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {spot.timeAgo}
                          </span>
                        </>
                      )}
                    </div>
                    {spot.author?.role && (
                      <span className="text-[11px] text-muted-foreground truncate leading-tight">
                        {spot.author.role}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div />
              )}

              {hasCoords && (
                <a
                  href={`https://www.google.com/maps?q=${spot!.lat},${spot!.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted hover:bg-muted/80 text-foreground text-[11px] font-semibold shrink-0 transition-colors"
                >
                  <Navigation className="size-3 text-primary" />
                  <span>Maps</span>
                </a>
              )}
            </div>
          )}

          {/* Row B: Animal Badges (Left-aligned, clean wrap) */}
          {categories.length > 0 && (
            <div className="flex items-center justify-start gap-1.5 flex-wrap shrink-0">
              {displayedCategories.map((animalName) => {
                const key = animalName.trim().toLowerCase();
                const pin =
                  animalPinMap?.[key] ||
                  spot?.pinName ||
                  "ph:paw-print-fill";
                return (
                  <span
                    key={animalName}
                    title={animalName}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent text-accent-foreground text-[11px] font-semibold uppercase tracking-wide"
                  >
                    <AnimalIcon pinName={pin} className="size-3.5 shrink-0" />
                    <span className="truncate max-w-[90px]">{animalName}</span>
                  </span>
                );
              })}

              {categories.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories((prev) => !prev)}
                  className="inline-flex items-center px-2 py-0.5 rounded-full bg-muted hover:bg-muted/80 text-muted-foreground text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                >
                  {showAllCategories ? "Less" : `+${categories.length - 3}`}
                </button>
              )}
            </div>
          )}

          {/* Row C: Location */}
          {spot?.address && (
            <div
              className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0 shrink-0"
              title={spot.address}
            >
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{spot.address}</span>
            </div>
          )}

          {/* Description */}
          {spot?.description && (
            <p className="text-sm font-medium text-muted-foreground leading-relaxed shrink-0 line-clamp-3">
              {spot.description}
            </p>
          )}

          {/* Photo Cards (2-Column Grid) */}
          {images.length > 0 && (
            <div className="grid grid-cols-2 gap-3 pt-0.5">
              {images.map((imgUrl, idx) => (
                <div
                  key={idx}
                  onClick={() => onPhotoClick?.(imgUrl, idx)}
                  className="aspect-[3/4] rounded-2xl overflow-hidden bg-muted cursor-pointer shadow-sm relative group shrink-0"
                >
                  <img
                    src={imgUrl}
                    alt={`spot-img-${idx}`}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}