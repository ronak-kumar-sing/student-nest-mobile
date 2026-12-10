import { createIdempotencyKey, http, type Page, type QueryValue } from '@/api/http';
import { bindTransport } from '@/api/transport';
import { getDB, type MockProperty } from '@/api/mock/db';
import { simulateLatency } from '@/api/mock/latency';
import { createMockError, getInjectedError, shouldInjectError } from '@/api/mock/errors';
import { ErrorCodes } from '@/api/errors';
import {
  getMockCurrentUserId,
  mockPropertyToOwnerDto,
  mockPropertyToPublicDto,
} from '@/api/mock/adapters';
import type {
  CreatePropertyDto,
  PropertyActionDto,
  PropertyOwnerDto,
  PropertyPublicDto,
} from './types';

export interface PropertiesApi {
  getProperty(id: string, signal?: AbortSignal): Promise<PropertyPublicDto>;
  getMyListings(
    params?: { status?: string; cursor?: string | null; limit?: number },
    signal?: AbortSignal,
  ): Promise<Page<PropertyOwnerDto>>;
  createProperty(
    input: CreatePropertyDto,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<PropertyOwnerDto>;
  actOnProperty(
    id: string,
    action: PropertyActionDto,
    signal?: AbortSignal,
  ): Promise<PropertyOwnerDto>;
}

// ─── HTTP Implementation ────────────────────────────────────────────

export const httpPropertiesApi: PropertiesApi = {
  async getProperty(id, signal) {
    return http.get<PropertyPublicDto>(`/v1/properties/${id}`, {
      signal,
      auth: 'optional',
    });
  },

  async getMyListings(params, signal) {
    const response = await http.get<Page<PropertyOwnerDto>>('/v1/properties/mine', {
      query: {
        status: params?.status ?? undefined,
        cursor: params?.cursor ?? undefined,
        limit: params?.limit ?? undefined,
      } as Record<string, QueryValue>,
      signal,
      auth: 'required',
    });

    const nextCursor =
      typeof response.nextCursor === 'string'
        ? response.nextCursor
        : null;

    return {
      items: response.items,
      nextCursor,
      hasMore: response.hasMore,
    };
  },

  async createProperty(input, idempotencyKey, signal) {
    return http.post<PropertyOwnerDto>('/v1/properties', input, {
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
      signal,
      auth: 'required',
    });
  },

  async actOnProperty(id, action, signal) {
    return http.post<PropertyOwnerDto>(
      `/v1/properties/${encodeURIComponent(id)}/actions`,
      action,
      {
        signal,
        auth: 'required',
      },
    );
  },
};

// ─── Mock Implementation ────────────────────────────────────────────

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

export const mockPropertiesApi: PropertiesApi = {
  async getProperty(id, _signal) {
    await simulateLatency();
    if (shouldInjectError()) {
      throw getInjectedError();
    }

    const db = getDB();
    const property = db.properties.find((p) => p.id === id);
    if (!property) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Property not found');
    }

    const currentUserId = getMockCurrentUserId('student');
    return mockPropertyToPublicDto(property, currentUserId);
  },

  async getMyListings(params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) {
      throw getInjectedError();
    }

    const db = getDB();
    const currentOwnerId = getMockCurrentUserId('owner');
    let listings = db.properties.filter((p) => p.ownerId === currentOwnerId);

    if (params?.status) {
      listings = listings.filter((p) => p.status === params.status);
    }

    const limit = params?.limit ?? 20;
    const offset = decodeCursor(params?.cursor);
    const total = listings.length;
    const paged = listings.slice(offset, offset + limit);
    const hasMore = offset + limit < total;
    const nextCursor = hasMore ? encodeCursor(offset + limit) : null;

    return {
      items: paged.map((p) => mockPropertyToOwnerDto(p)),
      nextCursor,
      hasMore,
    };
  },

  async createProperty(input, _idempotencyKey, _signal) {
    await simulateLatency();
    if (shouldInjectError()) {
      throw getInjectedError();
    }

    const db = getDB();
    const ownerId = getMockCurrentUserId('owner');
    const newProperty: MockProperty = {
      id: `prop-${Date.now()}`,
      title: input.title,
      rentPaise: input.rentPaise,
      depositPaise: input.depositPaise ?? input.rentPaise * 2,
      maintenancePaise: input.maintenancePaise ?? 0,
      billsPaise: 0,
      city: input.address.city,
      locality: input.address.locality,
      address: input.address.line1,
      roomType: input.roomType,
      genderPolicy:
        input.genderPolicy === 'male_only'
          ? 'male'
          : input.genderPolicy === 'female_only'
            ? 'female'
            : 'unisex',
      status: 'draft',
      ownerId,
      images: [],
      amenities: input.amenities ?? [],
      rating: 0,
      reviewCount: 0,
      nearbyColleges: (input.nearby ?? []).map((n) => n.name),
    };

    db.properties.unshift(newProperty);
    return mockPropertyToOwnerDto(newProperty);
  },

  async actOnProperty(id, action, _signal) {
    await simulateLatency();
    if (shouldInjectError()) {
      throw getInjectedError();
    }

    const db = getDB();
    const property = db.properties.find((p) => p.id === id);
    if (!property) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Property not found');
    }

    if (action.action === 'submit') {
      property.status = 'pending_review';
    } else if (action.action === 'withdraw') {
      property.status = 'draft';
    } else if (action.action === 'resume') {
      property.status = 'published';
    } else if (action.action === 'pause') {
      property.status = 'archived';
    }

    return mockPropertyToOwnerDto(property);
  },
};

export const propertiesApi = bindTransport('properties', {
  mock: mockPropertiesApi,
  http: httpPropertiesApi,
});
