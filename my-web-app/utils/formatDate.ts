export interface FormattedUploadTime {
  label: string;
  full: string;
}

export function formatUploadDateTime(
  rawDate?: string
): FormattedUploadTime | null {
  if (!rawDate) return null;
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return null;

  const datePart = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const hasTime = rawDate.includes("T") || rawDate.includes(":");
  const full = hasTime ? `${datePart}, ${timePart}` : datePart;

  if (!hasTime) {
    return { label: datePart, full };
  }

  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  let label: string;
  if (diffMins < 1) {
    label = "Just now";
  } else if (diffMins < 60) {
    label = `${diffMins}m ago`;
  } else if (diffHours < 24) {
    label = `${diffHours}h ago`;
  } else if (diffDays < 7) {
    label = `${diffDays}d ago`;
  } else {
    label = datePart;
  }

  return { label, full };
}