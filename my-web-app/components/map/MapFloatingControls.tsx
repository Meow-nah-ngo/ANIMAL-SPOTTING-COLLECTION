"use client";

import { Plus, Minus, LocateFixed, Loader2 } from "lucide-react";

interface MapFloatingControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateMe?: () => void;
  isLocating?: boolean;
}

export default function MapFloatingControls({
  onZoomIn,
  onZoomOut,
  onLocateMe,
  isLocating = false,
}: MapFloatingControlsProps) {
  return (
    <div className="flex flex-col gap-2.5">
      {/* ปุ่มระบุตำแหน่งปัจจุบัน */}
      {onLocateMe && (
        <button
          type="button"
          onClick={onLocateMe}
          disabled={isLocating}
          title="My Location"
          aria-label="My Location"
          className="size-10 md:size-12 rounded-full bg-card border border-border/70 ui-surface flex items-center justify-center text-primary hover:bg-muted active:scale-95 transition-all cursor-pointer disabled:opacity-70"
        >
          {isLocating ? (
            <Loader2 className="size-4 md:size-5 animate-spin" />
          ) : (
            <LocateFixed className="size-4 md:size-5" />
          )}
        </button>
      )}

      {/* ปุ่ม Zoom In / Out */}
      <div className="flex flex-col bg-card border border-border/70 rounded-full ui-surface overflow-hidden">
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom in"
          className="size-10 md:size-12 flex items-center justify-center text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="size-4 md:size-5" />
        </button>
        <div className="h-[1px] w-full bg-border/60" />
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom out"
          className="size-10 md:size-12 flex items-center justify-center text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer"
        >
          <Minus className="size-4 md:size-5" />
        </button>
      </div>
    </div>
  );
}