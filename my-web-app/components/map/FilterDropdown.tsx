"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";

interface FilterDropdownProps {
  onClick: () => void;
  selectedCount?: number;
  label?: string;
}

export default function FilterDropdown({
  onClick,
  selectedCount = 0,
  label = "Filter by Animal",
}: FilterDropdownProps) {
  const isActive = selectedCount > 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-200 active:scale-95 cursor-pointer ui-surface border ${
        isActive
          ? "bg-primary text-primary-foreground border-primary/80"
          : "bg-card/90 backdrop-blur-sm text-foreground border-border/70 hover:bg-accent hover:text-accent-foreground"
      }`}
    >
      <SlidersHorizontal
        className={`size-4 shrink-0 transition-transform duration-200 ${
          isActive ? "text-primary-foreground" : "text-primary"
        }`}
      />
      <span>{label}</span>

      {selectedCount > 0 && (
        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-primary-foreground/20 text-primary-foreground text-xs font-semibold">
          {selectedCount}
        </span>
      )}

      <ChevronDown
        className={`size-4 shrink-0 opacity-70 transition-transform duration-200 group-hover:translate-y-0.5 ${
          isActive ? "text-primary-foreground" : "text-muted-foreground"
        }`}
      />
    </button>
  );
}