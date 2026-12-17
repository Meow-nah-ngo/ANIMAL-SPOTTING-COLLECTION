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
  items = [{ id: "ALL", label: "ALL" }],
  activeItem = "ALL",
  onSelect,
}: AnimalFilterChipsProps) {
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
      {items.map((rawItem, idx) => {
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
            style={{ animationDelay: `${idx * 40}ms` }}
            className={`group animate-float-down inline-flex items-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 active:scale-95 cursor-pointer ${
              item.pinName ? "pl-2 pr-3.5 py-1.5" : "px-4 py-1.5"
            } ${
              isActive
                ? "bg-primary text-primary-foreground shadow-sm scale-[1.03]"
                : "bg-card/90 backdrop-blur-sm text-foreground hover:bg-accent hover:text-accent-foreground border border-border/70"
            }`}
          >
            {item.pinName && (
              <AnimalIcon
                pinName={item.pinName}
                className={`size-4 shrink-0 transition-transform duration-200 ${
                  isActive
                    ? "scale-110 -rotate-6"
                    : "group-hover:scale-125 group-hover:-rotate-6"
                }`}
              />
            )}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}