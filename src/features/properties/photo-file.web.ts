/** Reads a picked photo for upload. On the web its URI is a `blob:` or `data:` URL. */
export async function readPhoto(uri: string) {
  const blob = await (await fetch(uri)).blob();
  return { body: blob, sizeBytes: blob.size };
}
