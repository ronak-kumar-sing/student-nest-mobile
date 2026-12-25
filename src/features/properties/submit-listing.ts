import type { PropertiesApi } from './api';
import { toImageRefs, type ListingPhoto } from './photos';
import type { CreatePropertyDto, PropertyOwnerDto } from './types';

export interface SubmitListingInput {
  data: CreatePropertyDto;
  photos: ListingPhoto[];
  /** The draft an earlier attempt left behind. It is updated instead of creating a second one. */
  draftId?: string;
  idempotencyKey?: string;
  /** Called as soon as the draft exists, so a retry can pass it back as `draftId`. */
  onDraft: (id: string) => void;
}

/** Saves the listing, uploads its photos and sends it for review. */
export async function submitListing(
  api: PropertiesApi,
  { data, photos, draftId, idempotencyKey, onDraft }: SubmitListingInput,
): Promise<PropertyOwnerDto> {
  let id = draftId;
  if (id) {
    await api.updateProperty(id, data);
  } else {
    id = (await api.createProperty(data, idempotencyKey)).id;
    onDraft(id);
  }

  const slots = await api.requestImageUploads(
    id,
    photos.map((photo) => ({ contentType: 'image/jpeg', sizeBytes: photo.sizeBytes })),
  );
  await Promise.all(slots.map((slot, index) => api.uploadImage(slot, photos[index]!.uri)));
  await api.setImages(
    id,
    toImageRefs(
      photos,
      slots.map((slot) => slot.path),
    ),
  );

  return api.actOnProperty(id, { action: 'submit' });
}
