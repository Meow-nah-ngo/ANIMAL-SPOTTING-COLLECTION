"use client";

import AnimalIcon from "../spotModal/AnimalIcon";

export interface AnimalChipItem {
  id: string;
  label: string;
  pinName?: string;
}

interface AnimalFilterChipsProps {
  items?: (AnimalChipItem | string)[];
  activeItem?: string;
  onSelect?: (id: string) => void;
}

export default function AnimalFilterChips({
  items = [{ id: "ALL", label: "All" }],
  activeItem = "ALL",
  onSelect,
}: AnimalFilterChipsProps) {
  const toTitleCase = (s: string) =>
    s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const currentActive = (activeItem || "ALL").toLowerCase();

  const handleSelect = (id: string) => {
    if (id.toUpperCase() === "ALL") {
      onSelect?.("ALL");
      return;
    }
    onSelect?.(currentActive === id.toLowerCase() ? "ALL" : id);
  };

  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
      {items.map((rawItem) => {
        const item: AnimalChipItem =
          typeof rawItem === "string"
            ? { id: rawItem, label: rawItem }
            : rawItem;

        const isActive = currentActive === item.id.toLowerCase();

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            className={`animate-float-down inline-flex items-center gap-1.5 md:gap-2 rounded-full text-xs md:text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer ${
              item.pinName
                ? "pl-2 pr-3 md:pl-2.5 md:pr-4 py-1.5 md:py-2"
                : "px-3.5 md:px-5 py-1.5 md:py-2"
            } ${
              isActive
                ? "bg-primary text-primary-foreground ui-surface border border-primary/80"
                : "bg-card/90 backdrop-blur-sm text-foreground hover:bg-accent hover:text-accent-foreground border border-border/70 ui-surface"
            }`}
          >
            {item.pinName && (
              <AnimalIcon
                pinName={item.pinName}
                className="size-3.5 md:size-4.5 shrink-0"
              />
            )}
            <span>{toTitleCase(item.label)}</span>
          </button>
        );
      })}
    </div>
  );
}