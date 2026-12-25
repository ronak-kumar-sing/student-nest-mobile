import type { PropertyPublicDto } from '@/features/properties/types';

type Point = PropertyPublicDto['publicLocation'];

function usable(point?: Point): point is Point {
  return (
    !!point &&
    Number.isFinite(point.lat) &&
    Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lng) <= 180
  );
}

export function mapLink(
  property?: Pick<PropertyPublicDto, 'publicLocation' | 'exactLocation' | 'addressRevealed'>,
) {
  if (!property) return;
  const exact = property.addressRevealed && usable(property.exactLocation);
  const point = exact ? property.exactLocation : property.publicLocation;
  if (usable(point))
    return {
      exact,
      url: `https://www.google.com/maps/search/?api=1&query=${point.lat}%2C${point.lng}`,
    };
}

export function checkoutLink(bookingId: string) {
  const site = process.env.EXPO_PUBLIC_WEB_URL || 'https://student-nest.live';
  return `${site.replace(/\/+$/, '')}/checkout?booking=${encodeURIComponent(bookingId)}`;
}
