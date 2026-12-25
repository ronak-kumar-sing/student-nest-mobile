import { File } from 'expo-file-system';

/**
 * Reads a local photo for upload. The global `fetch` cannot read `file://` URIs
 * on every platform, so native uses the file system module.
 */
export async function readPhoto(uri: string) {
  const bytes = await new File(uri).bytes();
  return { body: bytes, sizeBytes: bytes.byteLength };
}
