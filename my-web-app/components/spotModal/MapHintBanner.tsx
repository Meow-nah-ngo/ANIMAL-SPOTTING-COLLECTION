"use client";

import { useState, useEffect } from "react";
import { Lightbulb, X } from "lucide-react";

const HINT_DISMISSED_KEY = "animal_spotting_hint_dismissed_v1";

export default function MapHintBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissed = sessionStorage.getItem(HINT_DISMISSED_KEY);
      if (!dismissed) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const handleClose = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(HINT_DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
  };

  if (!visible) return null;

  return (
    <div className="fixed top-16 md:top-20 left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 z-20 flex justify-center pointer-events-none">
      <div className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-card/95 backdrop-blur-sm border border-border/70 ui-surface text-xs md:text-sm text-foreground max-w-full">
        <Lightbulb className="size-4 text-amber-500 shrink-0" />
        <span className="truncate">
          <span className="font-semibold">Tip:</span>{" "}
          <span className="hidden sm:inline">
            Double-Click on the map to add new spot.
          </span>
          <span className="sm:hidden">
            Tap &amp; hold on the map to add a spot.
          </span>
        </span>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close tip"
          className="size-7 -mr-1.5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0 cursor-pointer"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}