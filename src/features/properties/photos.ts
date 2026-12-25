import type { Schemas } from '@/api/http/types';

/** Limits the API enforces on listing photos. */
export const PHOTO_MIN = 3;
export const PHOTO_MAX = 15;
export const PHOTO_MAX_SIDE = 2000;

/** A photo that is resized and ready to upload. */
export interface ListingPhoto {
  uri: string;
  width: number;
  height: number;
  sizeBytes: number;
}

/** The resize needed to keep the longest side within `maxSide`, or `null` if it already fits. */
export function resizeWithin(
  width: number,
  height: number,
  maxSide: number = PHOTO_MAX_SIDE,
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= maxSide) return null;
  return width >= height ? { width: maxSide } : { height: maxSide };
}

/** The body of `PUT /v1/properties/:id/images`. The first photo is the cover. */
export function toImageRefs(
  photos: ListingPhoto[],
  paths: string[],
): Schemas['ImageRefDto'][] {
  return photos.map((photo, index) => ({
    path: paths[index]!,
    order: index,
    isCover: index === 0,
    width: photo.width,
    height: photo.height,
  }));
}
