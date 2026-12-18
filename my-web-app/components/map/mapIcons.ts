import L from "leaflet";

interface SpotPhotoIconOptions {
  photoUrl?: string;
  fallbackIconCode?: string;
  isActive?: boolean;
}

interface ClusterIconOptions {
  iconCode?: string;
  count: number;
  isActive?: boolean;
  size?: number;
}

export function createSpotPhotoIcon({
  photoUrl,
  fallbackIconCode = "ph:paw-print-fill",
  isActive = false,
}: SpotPhotoIconOptions): L.DivIcon {
  return L.divIcon({
    className: `custom-pin-icon ${isActive ? "is-active" : ""}`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
    html: `<div class="pin-inner rounded-xl bg-white">${
      photoUrl
        ? `<img src="${photoUrl}" alt="spot" loading="lazy" decoding="async" class="pin-photo" />`
        : `<div class="w-full h-full flex items-center justify-center bg-accent text-secondary"><iconify-icon icon="${fallbackIconCode}" width="22" height="22"></iconify-icon></div>`
    }</div>`,
  });
}

export function createClusterIcon({
  iconCode = "ph:paw-print-fill",
  count,
  isActive = false,
  size = 36,
}: ClusterIconOptions): L.DivIcon {
  const iconPx = Math.max(12, Math.round(size * 0.34));
  const fontPx = Math.max(11, Math.round(size * 0.3));

  return L.divIcon({
    className: `custom-pin-icon ${isActive ? "is-active" : ""}`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="pin-inner rounded-full flex items-center justify-center gap-0.5 font-bold text-white ${
      isActive ? "bg-primary" : "bg-secondary"
    }" style="font-size:${fontPx}px"><iconify-icon icon="${iconCode}" width="${iconPx}" height="${iconPx}"></iconify-icon><span>${count}</span></div>`,
  });
}

export function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "custom-user-location-icon",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div class="w-[18px] h-[18px] rounded-full bg-primary border-[3px] border-white shadow-[0_0_0_6px_rgba(174,60,50,0.24),0_2px_6px_rgba(0,0,0,0.18)]"></div>`,
  });
}