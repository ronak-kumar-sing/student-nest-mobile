const CITY_NAME_MAP: Record<string, string> = {
  indore: 'Indore',
  bhopal: 'Bhopal',
  pune: 'Pune',
  bengaluru: 'Bengaluru',
};

/**
 * Formats a city slug from the API into the name shown to the user.
 */
export function getCityDisplayName(citySlug?: string | null): string | null {
  if (!citySlug) return null;
  const lower = citySlug.toLowerCase().trim();
  return CITY_NAME_MAP[lower] ?? (lower.charAt(0).toUpperCase() + lower.slice(1));
}
