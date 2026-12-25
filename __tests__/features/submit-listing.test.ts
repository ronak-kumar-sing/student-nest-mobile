import { httpPropertiesApi, mockPropertiesApi, type PropertiesApi } from '@/features/properties/api';
import { resizeWithin, type ListingPhoto } from '@/features/properties/photos';
import { submitListing } from '@/features/properties/submit-listing';
import type { CreatePropertyDto } from '@/features/properties/types';

jest.mock('@/api/mock/latency', () => ({ simulateLatency: () => Promise.resolve() }));
jest.mock('@/features/properties/photo-file', () => ({
  readPhoto: jest.fn(async (uri: string) => ({ body: `bytes of ${uri}`, sizeBytes: 100 })),
}));

const photo = (n: number): ListingPhoto => ({
  uri: `file:///photo-${n}.jpg`,
  width: 2000,
  height: 1500,
  sizeBytes: 1000 + n,
});
const photos = [photo(1), photo(2), photo(3)];

const data: CreatePropertyDto = {
  title: 'Sunny room near campus',
  description: 'A quiet furnished room ten minutes from the college gate, with WiFi.',
  roomType: 'pg',
  tenancyType: 'per_bed',
  capacity: 4,
  rentPaise: 850000,
  depositPaise: 1700000,
  genderPolicy: 'any',
  foodIncluded: 'none',
  minStayMonths: 1,
  noticePeriodDays: 30,
  showWhenFull: false,
  availableFrom: '2026-12-25',
  address: {
    line1: '12 Shanti Nagar',
    locality: 'Vijay Nagar',
    city: 'Indore',
    state: 'Madhya Pradesh',
    pincode: '452010',
  },
  geo: { lat: 22.75, lng: 75.89 },
};

function fakeApi() {
  return {
    createProperty: jest.fn().mockResolvedValue({ id: 'new-1' }),
    updateProperty: jest.fn().mockResolvedValue({ id: 'new-1' }),
    requestImageUploads: jest.fn().mockResolvedValue(
      photos.map((_, i) => ({ path: `p/${i}.jpg`, uploadUrl: `https://u/${i}`, method: 'PUT' })),
    ),
    uploadImage: jest.fn().mockResolvedValue(undefined),
    setImages: jest.fn().mockResolvedValue({ id: 'new-1' }),
    actOnProperty: jest.fn().mockResolvedValue({ id: 'new-1', status: 'pending_review' }),
  };
}

describe('submitListing', () => {
  it('uploads the photos, makes the first one the cover, then submits', async () => {
    const api = fakeApi();
    const onDraft = jest.fn();

    await submitListing(api as unknown as PropertiesApi, { data, photos, onDraft });

    expect(onDraft).toHaveBeenCalledWith('new-1');
    expect(api.requestImageUploads).toHaveBeenCalledWith('new-1', [
      { contentType: 'image/jpeg', sizeBytes: 1001 },
      { contentType: 'image/jpeg', sizeBytes: 1002 },
      { contentType: 'image/jpeg', sizeBytes: 1003 },
    ]);
    expect(api.uploadImage).toHaveBeenCalledTimes(3);
    expect(api.setImages).toHaveBeenCalledWith('new-1', [
      { path: 'p/0.jpg', order: 0, isCover: true, width: 2000, height: 1500 },
      { path: 'p/1.jpg', order: 1, isCover: false, width: 2000, height: 1500 },
      { path: 'p/2.jpg', order: 2, isCover: false, width: 2000, height: 1500 },
    ]);
    expect(api.actOnProperty).toHaveBeenCalledWith('new-1', { action: 'submit' });
  });

  it('reuses the draft on a second attempt instead of creating another', async () => {
    const api = fakeApi();
    api.uploadImage.mockRejectedValueOnce(new Error('offline'));
    let draftId: string | undefined;
    const input = { data, photos, onDraft: (id: string) => (draftId = id) };

    await expect(submitListing(api as unknown as PropertiesApi, input)).rejects.toThrow('offline');
    expect(api.actOnProperty).not.toHaveBeenCalled();

    await submitListing(api as unknown as PropertiesApi, { ...input, draftId });

    expect(api.createProperty).toHaveBeenCalledTimes(1);
    expect(api.updateProperty).toHaveBeenCalledWith('new-1', data);
    expect(api.actOnProperty).toHaveBeenCalledTimes(1);
  });
});

describe('photo upload', () => {
  const slot = {
    path: 'p/0.jpg',
    uploadUrl: 'https://storage.example/upload',
    method: 'PUT' as const,
    headers: { 'Content-Type': 'image/jpeg' },
    expiresAt: '2026-12-25T10:10:00.000Z',
  };
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('sends the file to the signed URL with the method and headers from the API', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await httpPropertiesApi.uploadImage(slot, 'file:///photo-1.jpg');

    expect(fetchMock).toHaveBeenCalledWith(slot.uploadUrl, {
      method: 'PUT',
      headers: slot.headers,
      body: 'bytes of file:///photo-1.jpg',
    });
  });

  it('reports a rejected upload', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 }) as unknown as typeof fetch;

    await expect(httpPropertiesApi.uploadImage(slot, 'file:///photo-1.jpg')).rejects.toMatchObject({
      code: 'UPLOAD_NOT_FOUND',
      statusCode: 403,
    });
  });

  it('resizes only photos larger than the limit, keeping the shape', () => {
    expect(resizeWithin(4000, 3000)).toEqual({ width: 2000 });
    expect(resizeWithin(3000, 4000)).toEqual({ height: 2000 });
    expect(resizeWithin(1600, 1200)).toBeNull();
  });
});

describe('mock backend', () => {
  it('refuses to submit a listing until it has three photos', async () => {
    const created = await mockPropertiesApi.createProperty(data);

    await expect(
      mockPropertiesApi.actOnProperty(created.id, { action: 'submit' }),
    ).rejects.toMatchObject({ code: 'LISTING_INCOMPLETE' });

    const submitted = await submitListing(mockPropertiesApi, {
      data,
      photos,
      draftId: created.id,
      onDraft: () => {},
    });

    expect(submitted.status).toBe('pending_review');
    expect(submitted.images.map((image) => image.url)).toEqual(photos.map((p) => p.uri));
  });
});
