"use client";

import { useState, useRef, useEffect } from "react";
import { Filter, Search, Clock, X, MapPin, Loader2 } from "lucide-react";
import AnimalFilterChips, { AnimalChipItem } from "./AnimalFilterChips";

export interface LocationSearchResult {
  name: string;
  lat: number;
  lng: number;
}

interface SearchBarProps {
  value?: string;
  onChange?: (value: string) => void;
  onSelectLocation?: (location: LocationSearchResult) => void;
  placeholder?: string;
  animalItems?: AnimalChipItem[];
  activeAnimal?: string;
  onSelectAnimal?: (animal: string) => void;
  onFilterClick?: () => void;
  recentSearches?: LocationSearchResult[];
  userCenter?: { lat: number; lng: number } | null;
  onOpenChange?: (open: boolean) => void;
}

const STORAGE_KEY = "animal_spotting_recent_locations_v2";
const DEFAULT_CENTER = { lat: 13.651028246362888, lng: 100.49416681954621 };
const THAILAND_BBOX = "97.2,5.4,105.8,20.6";
const queryCache = new Map<string, LocationSearchResult[]>();

function getDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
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

export default function SearchBar({
  value = "",
  onChange,
  onSelectLocation,
  placeholder = "Search area",
  animalItems,
  activeAnimal = "ALL",
  onSelectAnimal,
  onFilterClick,
  recentSearches: propRecentSearches,
  userCenter: propUserCenter,
  onOpenChange,
}: SearchBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const updateOpen = (next: boolean) => {
    setIsOpen(next);
    onOpenChange?.(next);
  };
  const [recentSearches, setRecentSearches] = useState<LocationSearchResult[]>(
    propRecentSearches || []
  );
  const [suggestions, setSuggestions] = useState<LocationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const userCenter = propUserCenter ?? DEFAULT_CENTER;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (propRecentSearches) {
      setRecentSearches(propRecentSearches);
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRecentSearches(parsed);
      }
    } catch {
      // ignore
    }
  }, [propRecentSearches]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        updateOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const query = value.trim();
    if (!isOpen || query.length < 2) {
      if (query.length < 2) setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const cacheKey = `${query.toLowerCase()}|${userCenter.lat.toFixed(
      2
    )},${userCenter.lng.toFixed(2)}`;
    const cached = queryCache.get(cacheKey);
    if (cached) {
      setSuggestions(cached);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
          query
        )}&lat=${userCenter.lat}&lon=${
          userCenter.lng
        }&bbox=${THAILAND_BBOX}&limit=8`;

        const res = await fetch(photonUrl, { signal: controller.signal });
        if (!res.ok) throw new Error("Photon request failed");
        const data = await res.json();

        const features = Array.isArray(data?.features) ? data.features : [];
        const mapped: LocationSearchResult[] = features
          .map((f: any) => {
            const p = f.properties || {};
            const parts = [p.name, p.city || p.county, p.state].filter(Boolean);
            const [lng, lat] = f.geometry?.coordinates || [0, 0];
            return {
              name: parts.length > 0 ? parts.join(", ") : p.country || query,
              lat: Number(lat),
              lng: Number(lng),
            };
          })
          .filter((item: LocationSearchResult) => !Number.isNaN(item.lat))
          .sort(
            (a: LocationSearchResult, b: LocationSearchResult) =>
              getDistanceKm(userCenter.lat, userCenter.lng, a.lat, a.lng) -
              getDistanceKm(userCenter.lat, userCenter.lng, b.lat, b.lng)
          )
          .slice(0, 5);

        queryCache.set(cacheKey, mapped);
        setSuggestions(mapped);
      } catch (err: any) {
        if (err.name === "AbortError") return;
        try {
          const offset = 0.5;
          const viewbox = `${userCenter.lng - offset},${
            userCenter.lat + offset
          },${userCenter.lng + offset},${userCenter.lat - offset}`;
          const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            query
          )}&countrycodes=th&viewbox=${viewbox}&limit=8&accept-language=th,en`;
          const res = await fetch(nomUrl, { signal: controller.signal });
          const data = await res.json();

          if (Array.isArray(data)) {
            const mapped: LocationSearchResult[] = data
              .map((item: any) => ({
                name: item.display_name,
                lat: parseFloat(item.lat),
                lng: parseFloat(item.lon),
              }))
              .sort(
                (a, b) =>
                  getDistanceKm(userCenter.lat, userCenter.lng, a.lat, a.lng) -
                  getDistanceKm(userCenter.lat, userCenter.lng, b.lat, b.lng)
              )
              .slice(0, 5);

            queryCache.set(cacheKey, mapped);
            setSuggestions(mapped);
          }
        } catch (fallbackErr: any) {
          if (fallbackErr.name !== "AbortError") {
            console.error("Search fallback error:", fallbackErr);
          }
        }
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, isOpen, userCenter.lat, userCenter.lng]);

  const saveRecentSearches = (items: LocationSearchResult[]) => {
    setRecentSearches(items);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  };

  const handleRemoveRecent = (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    saveRecentSearches(recentSearches.filter((s) => s.name !== name));
  };

  const handleClearAllRecent = (e: React.MouseEvent) => {
    e.stopPropagation();
    saveRecentSearches([]);
  };

  const handleSelectLocation = (loc: LocationSearchResult) => {
    const shortName = loc.name.split(",").slice(0, 2).join(",").trim();
    const cleanLoc = { ...loc, name: shortName };

    onChange?.(shortName);
    onSelectLocation?.(cleanLoc);
    updateOpen(false);

    saveRecentSearches(
      [cleanLoc, ...recentSearches.filter((s) => s.name !== shortName)].slice(
        0,
        6
      )
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && value.trim() && suggestions.length > 0) {
      handleSelectLocation(suggestions[0]);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full md:w-[430px] z-30">
      {/* Search Input Box */}
      <div
        className={`flex items-center h-11 md:h-12 bg-card border border-border/70 px-3.5 md:px-4 gap-2.5 ui-surface transition-colors ${
          isOpen
            ? "rounded-t-2xl rounded-b-none border-b-border/40"
            : "rounded-full"
        }`}
      >
        {/* Left Search / Loading Icon */}
        {isSearching ? (
          <Loader2 className="size-4 md:size-4.5 text-primary animate-spin shrink-0" />
        ) : (
          <Search className="size-4 md:size-4.5 text-muted-foreground shrink-0" />
        )}

        {/* Input */}
        <input
          type="text"
          value={value}
          onFocus={() => updateOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            onChange?.(e.target.value);
            if (!isOpen) updateOpen(true);
          }}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-sm md:text-base font-normal text-foreground placeholder:font-normal placeholder:text-muted-foreground/75 outline-none min-w-0"
        />

        {/* Clear Button */}
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange?.("");
              setSuggestions([]);
            }}
            className="text-muted-foreground hover:text-foreground size-7 flex items-center justify-center rounded-full hover:bg-muted/80 cursor-pointer shrink-0"
          >
            <X className="size-4" />
          </button>
        )}

        {/* Mobile Filter Button (ขวาสุด แยกด้วยเส้นคั่นบาง ๆ) */}
        <div className="flex items-center gap-2 shrink-0 md:hidden">
          <div className="h-5 w-px bg-border/80" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFilterClick?.();
            }}
            className="text-primary hover:bg-accent size-8 -mr-1.5 rounded-full cursor-pointer flex items-center justify-center transition-colors"
            aria-label="Filter"
          >
            <Filter className="size-4 stroke-[2.2]" />
          </button>
        </div>
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 bg-card border border-t-0 border-border/70 rounded-b-2xl ui-surface z-40 overflow-hidden p-3 flex flex-col gap-3">
          {/* Mobile Quick Filter Chips */}
          <div className="w-full overflow-x-auto no-scrollbar md:hidden">
            <AnimalFilterChips
              items={animalItems}
              activeItem={activeAnimal}
              onSelect={(animal) => onSelectAnimal?.(animal)}
            />
          </div>

          {/* 1. Search results */}
          {value.trim().length >= 2 && (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground px-2 pt-1">
                {isSearching ? "Searching places..." : "Locations"}
              </span>

              {!isSearching && suggestions.length === 0 ? (
                <div className="px-2 py-3 text-xs text-muted-foreground text-center">
                  No places found
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-border/40">
                  {suggestions.map((loc, idx) => (
                    <div
                      key={`${loc.lat}-${loc.lng}-${idx}`}
                      onClick={() => handleSelectLocation(loc)}
                      className="flex items-start gap-2.5 px-2 py-2.5 hover:bg-muted/50 rounded-xl cursor-pointer group"
                    >
                      <MapPin className="size-4 text-primary shrink-0 mt-0.5" />
                      <span className="text-xs sm:text-sm text-foreground/90 line-clamp-2 font-normal group-hover:text-foreground">
                        {loc.name}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. Recent searches */}
          {!value.trim() && recentSearches.length > 0 && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between px-2 pt-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Recent
                </span>
                <button
                  type="button"
                  onClick={handleClearAllRecent}
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                >
                  Clear all
                </button>
              </div>

              <div className="flex flex-col divide-y divide-border/40">
                {recentSearches.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectLocation(item)}
                    className="flex items-center justify-between px-2 py-2.5 hover:bg-muted/50 rounded-xl cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Clock className="size-3.5 text-muted-foreground shrink-0 group-hover:text-foreground" />
                      <span className="text-xs sm:text-sm text-foreground/90 truncate font-normal group-hover:text-foreground">
                        {item.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveRecent(e, item.name)}
                      className="p-1 text-muted-foreground hover:text-foreground rounded-full hover:bg-muted cursor-pointer"
                      aria-label="Remove search"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}