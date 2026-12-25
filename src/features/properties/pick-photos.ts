import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { readPhoto } from './photo-file';
import { resizeWithin, type ListingPhoto } from './photos';

/** Resizes to the upload limits and converts to JPEG, so HEIC and PNG files work too. */
async function preparePhoto(asset: ImagePicker.ImagePickerAsset): Promise<ListingPhoto> {
  const context = ImageManipulator.manipulate(asset.uri);
  const resize = resizeWithin(asset.width, asset.height);
  if (resize) context.resize(resize);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const { sizeBytes } = await readPhoto(saved.uri);
  return { uri: saved.uri, width: saved.width, height: saved.height, sizeBytes };
}

/** Opens the photo library and returns up to `limit` photos, ready to upload. */
export async function pickListingPhotos(limit: number): Promise<ListingPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
  });
  if (result.canceled) return [];

  const photos: ListingPhoto[] = [];
  // One at a time: decoding many large photos at once can run out of memory.
  for (const asset of result.assets.slice(0, limit)) {
    photos.push(await preparePhoto(asset));
  }
  return photos;
}
