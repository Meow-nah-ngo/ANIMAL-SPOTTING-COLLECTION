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
}

const STORAGE_KEY = "animal_spotting_recent_locations_v2";

// Fallback default center (KMUTT Bangmod)
const DEFAULT_CENTER = { lat: 13.651028246362888, lng: 100.49416681954621 };

// Thailand bounding box for Photon: minLon,minLat,maxLon,maxLat
const THAILAND_BBOX = "97.2,5.4,105.8,20.6";

// In-memory query cache for instant repeat/backspace searches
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
}: SearchBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<LocationSearchResult[]>(
    propRecentSearches || []
  );
  const [suggestions, setSuggestions] = useState<LocationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const userCenter = propUserCenter ?? DEFAULT_CENTER;
  const containerRef = useRef<HTMLDivElement>(null);

  // Load recent searches from LocalStorage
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

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fast autocomplete search (Cache -> Photon API -> sort close to far)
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
        // Photon is optimized for fast autocomplete with native proximity bias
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

        // Fallback to Nominatim if Photon is unavailable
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
    const updated = recentSearches.filter((s) => s.name !== name);
    saveRecentSearches(updated);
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
    setIsOpen(false);

    const updated = [
      cleanLoc,
      ...recentSearches.filter((s) => s.name !== shortName),
    ].slice(0, 6);
    saveRecentSearches(updated);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && value.trim() && suggestions.length > 0) {
      handleSelectLocation(suggestions[0]);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full md:w-80 z-30">
      {/* Search Input Box */}
      <div
        className={`flex items-center bg-card border border-border px-4 py-2.5 gap-3 shadow-md ${
          isOpen
            ? "rounded-t-2xl rounded-b-none border-b-border/40"
            : "rounded-full"
        }`}
      >
        {/* Mobile Filter Button */}
        <div className="flex items-center gap-2.5 shrink-0 md:hidden">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFilterClick?.();
            }}
            className="text-[#c85a42] hover:opacity-80 cursor-pointer flex items-center justify-center"
            aria-label="Filter"
          >
            <Filter className="size-4 stroke-[2.2]" />
          </button>
          <div className="h-4 w-[1px] bg-border" />
        </div>

        {/* Input */}
        <input
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            onChange?.(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-sm font-light text-foreground placeholder:font-light placeholder:text-muted-foreground/60 outline-none min-w-0"
        />

        {/* Clear button or Search / Loading Icon */}
        {value ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange?.("");
              setSuggestions([]);
            }}
            className="text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
          >
            <X className="size-4" />
          </button>
        ) : isSearching ? (
          <Loader2 className="size-4 text-primary animate-spin shrink-0" />
        ) : (
          <Search className="size-4 text-primary shrink-0 hidden md:block" />
        )}
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 bg-card border border-t-0 border-border rounded-b-2xl shadow-xl z-50 overflow-hidden p-3 flex flex-col gap-3">
          {/* Mobile Quick Filter Chips */}
          <div className="w-full overflow-x-auto no-scrollbar md:hidden">
            <AnimalFilterChips
              items={animalItems}
              activeItem={activeAnimal}
              onSelect={(animal) => onSelectAnimal?.(animal)}
            />
          </div>

          {/* 1. Search results (cached + sorted close -> far) */}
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
                      <span className="text-xs sm:text-sm text-foreground/90 line-clamp-2 font-light group-hover:text-foreground">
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
                      <span className="text-xs sm:text-sm text-foreground/90 truncate font-light group-hover:text-foreground">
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