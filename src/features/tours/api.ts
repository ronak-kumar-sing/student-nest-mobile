import { createIdempotencyKey, http, type Page, type QueryValue } from '@/api/http';
import { bindTransport } from '@/api/transport';
import { getDB, type MockTour } from '@/api/mock/db';
import { simulateLatency } from '@/api/mock/latency';
import { createMockError, getInjectedError, shouldInjectError } from '@/api/mock/errors';
import { ErrorCodes } from '@/api/errors';
import { getMockCurrentUserId } from '@/api/mock/adapters';
import type { CreateTourDto, TourActionDto, TourDto } from './types';

export interface ToursApi {
  getTours(
    params?: { role?: 'student' | 'owner'; status?: string; cursor?: string | null; limit?: number },
    signal?: AbortSignal,
  ): Promise<Page<TourDto>>;
  getTour(id: string, signal?: AbortSignal): Promise<TourDto>;
  createTour(
    input: CreateTourDto,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<TourDto>;
  actOnTour(id: string, action: TourActionDto, signal?: AbortSignal): Promise<TourDto>;
}

// ─── HTTP Implementation ────────────────────────────────────────────

export const httpToursApi: ToursApi = {
  async getTours(params, signal) {
    const response = await http.get<Page<TourDto>>('/v1/tours', {
      query: {
        role: params?.role ?? undefined,
        status: params?.status ?? undefined,
        cursor: params?.cursor ?? undefined,
        limit: params?.limit ?? undefined,
      } as Record<string, QueryValue>,
      signal,
      auth: 'required',
    });

    return {
      items: response.items,
      nextCursor: typeof response.nextCursor === 'string' ? response.nextCursor : null,
      hasMore: response.hasMore,
    };
  },

  async getTour(id, signal) {
    return http.get<TourDto>(`/v1/tours/${encodeURIComponent(id)}`, {
      signal,
      auth: 'required',
    });
  },

  async createTour(input, idempotencyKey, signal) {
    return http.post<TourDto>('/v1/tours', input, {
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
      signal,
      auth: 'required',
    });
  },

  async actOnTour(id, action, signal) {
    return http.post<TourDto>(`/v1/tours/${encodeURIComponent(id)}/actions`, action, {
      signal,
      auth: 'required',
    });
  },
};

// ─── Mock Helpers ───────────────────────────────────────────────────

function encodeCursor(offset: number): string {
  return typeof btoa === 'function' ? btoa(String(offset)) : String(offset);
}

function decodeCursor(cursor: string | null | undefined): number {
  if (!cursor) return 0;
  try {
    const raw = typeof atob === 'function' ? atob(cursor) : cursor;
    const num = parseInt(raw, 10);
    return isNaN(num) ? 0 : num;
  } catch {
    return 0;
  }
}

function adaptTourStatus(raw: MockTour['status']): TourDto['status'] {
  if (raw === 'pending' || raw === 'rescheduled') return 'requested';
  return raw;
}

export function mockTourToDto(tour: MockTour, includeSecrets: boolean): TourDto {
  const db = getDB();
  const property = db.properties.find((p) => p.id === tour.propertyId);
  const owner = db.users.find((u) => u.id === tour.ownerId);
  const status = adaptTourStatus(tour.status);
  const isConfirmed = status === 'confirmed';
  const mode: TourDto['mode'] = tour.mode ?? 'in_person';
  const citySlug = property ? property.city.toLowerCase() : 'indore';

  return {
    id: tour.id,
    status,
    mode,
    propertyId: tour.propertyId,
    studentId: tour.studentId,
    ownerId: tour.ownerId,
    property: {
      id: tour.propertyId,
      title: property?.title ?? 'Student Room',
      coverImage: property?.images[0] ?? '',
      locality: property?.locality ?? 'Vijay Nagar',
      citySlug,
      address:
        includeSecrets && isConfirmed && mode === 'in_person'
          ? {
              locality: property?.locality ?? 'Vijay Nagar',
              city: property?.city ?? 'Indore',
              citySlug,
              state: 'Madhya Pradesh',
              pincode: '452010',
              line1: tour.address ?? property?.address ?? 'House #100',
            }
          : undefined,
    },
    proposedSlots: tour.proposedSlots,
    proposedBy: tour.proposedBy ?? 'student',
    scheduledAt: tour.confirmedSlot ?? undefined,
    meetingLink: includeSecrets && isConfirmed && mode === 'video' ? tour.meetingLink : undefined,
    note: tour.note,
    history: [
      {
        status,
        at: tour.updatedAt ?? tour.createdAt,
        by: tour.studentId,
      },
    ],
    contact:
      includeSecrets && isConfirmed
        ? {
            name: owner?.displayName ?? 'Verified Owner',
            phone: owner?.phone ?? '+919876543212',
          }
        : undefined,
    createdAt: tour.createdAt,
    updatedAt: tour.updatedAt ?? tour.createdAt,
  };
}

// ─── Mock Implementation ────────────────────────────────────────────

export const mockToursApi: ToursApi = {
  async getTours(params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const role = params?.role ?? 'student';
    const currentUserId = getMockCurrentUserId(role);

    let list = db.tours.filter((t) =>
      role === 'owner' ? t.ownerId === currentUserId : t.studentId === currentUserId,
    );

    if (params?.status) {
      list = list.filter((t) => adaptTourStatus(t.status) === params.status);
    }

    const sorted = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const limit = params?.limit ?? 20;
    const offset = decodeCursor(params?.cursor);
    const paged = sorted.slice(offset, offset + limit);
    const hasMore = offset + limit < sorted.length;

    return {
      items: paged.map((t) => mockTourToDto(t, false)),
      nextCursor: hasMore ? encodeCursor(offset + limit) : null,
      hasMore,
    };
  },

  async getTour(id, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const tour = db.tours.find((t) => t.id === id);
    if (!tour) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Tour not found');
    }
    return mockTourToDto(tour, true);
  },

  async createTour(input, _idempotencyKey, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const property = db.properties.find((p) => p.id === input.propertyId);
    if (!property || property.status !== 'published') {
      throw createMockError(404, ErrorCodes.PROPERTY_UNAVAILABLE, 'Property is unavailable');
    }

    const studentId = getMockCurrentUserId('student');
    const now = new Date().toISOString();
    const newTour: MockTour = {
      id: `tour-${Date.now()}`,
      propertyId: input.propertyId,
      studentId,
      ownerId: property.ownerId,
      mode: input.mode,
      status: 'requested',
      proposedSlots: input.proposedSlots,
      proposedBy: 'student',
      confirmedSlot: null,
      address: property.address,
      note: input.note,
      createdAt: now,
      updatedAt: now,
    };

    db.tours.unshift(newTour);
    return mockTourToDto(newTour, true);
  },

  async actOnTour(id, action, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const tour = db.tours.find((t) => t.id === id);
    if (!tour) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Tour not found');
    }

    const now = new Date().toISOString();
    tour.updatedAt = now;

    if (action.action === 'confirm') {
      tour.status = 'confirmed';
      tour.confirmedSlot = action.slot ?? tour.proposedSlots[0] ?? now;
      if (action.meetingLink) tour.meetingLink = action.meetingLink;
    } else if (action.action === 'propose') {
      tour.status = 'requested';
      if (action.proposedSlots && action.proposedSlots.length > 0) {
        tour.proposedSlots = action.proposedSlots;
      }
      tour.proposedBy = tour.proposedBy === 'student' ? 'owner' : 'student';
      if (action.meetingLink) tour.meetingLink = action.meetingLink;
    } else if (action.action === 'decline') {
      tour.status = 'declined';
    } else if (action.action === 'cancel') {
      tour.status = 'cancelled';
    } else if (action.action === 'mark_no_show') {
      tour.status = 'cancelled';
    }

    return mockTourToDto(tour, true);
  },
};

export const toursApi = bindTransport('tours', {
  mock: mockToursApi,
  http: httpToursApi,
});
