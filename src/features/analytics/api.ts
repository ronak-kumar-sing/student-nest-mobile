import { http, type QueryValue } from '@/api/http';
import { bindTransport } from '@/api/transport';
import { getDB } from '@/api/mock/db';
import { simulateLatency } from '@/api/mock/latency';
import { getInjectedError, shouldInjectError } from '@/api/mock/errors';
import { getMockCurrentUserId } from '@/api/mock/adapters';
import { getAnalyticsDateRange } from './mappers';
import type { OwnerSummaryDto, PropertyAnalyticsDto } from './types';

export interface AnalyticsApi {
  getOwnerSummary(
    params?: { from?: string; to?: string },
    signal?: AbortSignal,
  ): Promise<OwnerSummaryDto>;
  getPropertyAnalytics(
    propertyId: string,
    params?: { from?: string; to?: string; granularity?: 'day' | 'week' },
    signal?: AbortSignal,
  ): Promise<PropertyAnalyticsDto>;
}

// ─── HTTP Implementation ────────────────────────────────────────────

export const httpAnalyticsApi: AnalyticsApi = {
  async getOwnerSummary(params, signal) {
    return http.get<OwnerSummaryDto>('/v1/owners/analytics/summary', {
      query: {
        from: params?.from ?? undefined,
        to: params?.to ?? undefined,
      } as Record<string, QueryValue>,
      signal,
      auth: 'required',
    });
  },

  async getPropertyAnalytics(propertyId, params, signal) {
    return http.get<PropertyAnalyticsDto>(
      `/v1/owners/analytics/properties/${encodeURIComponent(propertyId)}`,
      {
        query: {
          from: params?.from ?? undefined,
          to: params?.to ?? undefined,
          granularity: params?.granularity ?? undefined,
        } as Record<string, QueryValue>,
        signal,
        auth: 'required',
      },
    );
  },
};

// ─── Mock Implementation ────────────────────────────────────────────

export const mockAnalyticsApi: AnalyticsApi = {
  async getOwnerSummary(params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const ownerId = getMockCurrentUserId('owner');
    const ownerListings = db.properties.filter((p) => p.ownerId === ownerId);
    const ownerBookings = db.bookings.filter((b) => b.ownerId === ownerId);
    const ownerTours = db.tours.filter((t) => t.ownerId === ownerId);
    const ownerInquiries = db.inquiries.filter((i) => i.ownerId === ownerId);

    const range =
      params?.from && params?.to
        ? { from: params.from, to: params.to }
        : getAnalyticsDateRange(7);

    const baseListings = Math.max(1, ownerListings.length);
    const totalViews = baseListings * 48;
    const totalFavorites = baseListings * 7;
    const totalInquiries = Math.max(ownerInquiries.length, baseListings * 3);
    const totalTours = Math.max(ownerTours.length, baseListings * 2);
    const totalRequests = Math.max(ownerBookings.length, 2);
    const approved = Math.max(
      ownerBookings.filter((b) => b.status === 'approved' || b.status === 'checked_in').length,
      1,
    );

    const daysCount = 7;
    const startMs = new Date(range.to).getTime() - (daysCount - 1) * 86400000;
    const series = Array.from({ length: daysCount }, (_, idx) => {
      const dateStr = new Date(startMs + idx * 86400000).toISOString().slice(0, 10);
      const weight = [0.11, 0.14, 0.17, 0.13, 0.12, 0.19, 0.14][idx] ?? 0.14;
      return {
        date: dateStr,
        views: Math.max(4, Math.round(totalViews * weight)),
        favorites: Math.max(1, Math.round(totalFavorites * weight)),
        inquiries: Math.max(1, Math.round(totalInquiries * weight)),
        tours: idx % 2 === 0 ? 1 : 0,
        bookingRequests: idx % 3 === 0 ? 1 : 0,
        bookingsApproved: idx === 2 ? 1 : 0,
      };
    });

    return {
      range,
      previousRange: range,
      listings: ownerListings.filter((p) => p.status === 'published').length,
      totals: {
        views: totalViews,
        favorites: totalFavorites,
        inquiries: totalInquiries,
        tours: totalTours,
        bookingRequests: totalRequests,
        bookingsApproved: approved,
      },
      previousTotals: {
        views: Math.round(totalViews * 0.85),
        favorites: Math.round(totalFavorites * 0.9),
        inquiries: Math.max(1, totalInquiries - 1),
        tours: Math.max(1, totalTours - 1),
        bookingRequests: totalRequests,
        bookingsApproved: approved,
      },
      changeBps: {
        views: 1500,
        favorites: 1100,
        inquiries: 800,
        tours: 500,
        bookingRequests: 0,
        bookingsApproved: 0,
      },
      conversion: {
        viewToInquiryBps: Math.round((totalInquiries / totalViews) * 10000),
        viewToTourBps: Math.round((totalTours / totalViews) * 10000),
        viewToBookingRequestBps: Math.round((totalRequests / totalViews) * 10000),
        bookingRequestToApprovedBps: Math.round((approved / totalRequests) * 10000),
        viewToBookingBps: Math.round((approved / totalViews) * 10000),
      },
      response: {
        bookingResponseRateBps: 9400,
        bookingAvgResponseMins: 42,
        messageResponseRateBps: 9600,
        messageAvgResponseMins: 18,
      },
      series,
    };
  },

  async getPropertyAnalytics(propertyId, params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const property = db.properties.find((p) => p.id === propertyId);
    const range =
      params?.from && params?.to
        ? { from: params.from, to: params.to }
        : getAnalyticsDateRange(7);

    return {
      propertyId,
      title: property?.title ?? 'Student Room',
      range,
      granularity: params?.granularity ?? 'day',
      series: [],
      funnel: {
        views: 142,
        favorites: 18,
        inquiries: 6,
        tours: 4,
        bookingRequests: 3,
        bookingsApproved: 1,
        conversion: {
          viewToInquiryBps: 422,
          viewToTourBps: 281,
          viewToBookingRequestBps: 211,
          bookingRequestToApprovedBps: 3333,
          viewToBookingBps: 70,
        },
      },
      today: {
        views: 12,
        favorites: 2,
        inquiries: 1,
        tours: 0,
        bookingRequests: 0,
        bookingsApproved: 0,
        date: new Date().toISOString().slice(0, 10),
        since: range.to,
      },
    };
  },
};

export const analyticsApi = bindTransport('analytics', {
  mock: mockAnalyticsApi,
  http: httpAnalyticsApi,
});
