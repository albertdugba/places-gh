// One formatter, made once: toLocaleString builds a new one on every call.
const counts = new Intl.NumberFormat('en-GH');

export const formatCount = (value: number) => counts.format(value);

export function formatDistance(metres: number | null) {
  if (metres == null) return '';

  return metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`;
}

// Drops empty parts and repeats: ["Osu", "Accra", "Accra"] → ["Osu", "Accra"].
export const distinctParts = (parts: (string | null | undefined)[]) =>
  [...new Set(parts.filter(Boolean))] as string[];
