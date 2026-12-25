import { useQuery } from '@tanstack/react-query';
import { queryKeyRoots } from '@/api/query-keys';
import { analyticsApi } from './api';
import type { OwnerSummaryDto, PropertyAnalyticsDto } from './types';

export const analyticsKeys = {
  all: [queryKeyRoots.analytics] as const,
  summary: (params?: { from?: string; to?: string }) =>
    [...analyticsKeys.all, 'summary', params] as const,
  property: (propertyId: string, params?: { from?: string; to?: string; granularity?: 'day' | 'week' }) =>
    [...analyticsKeys.all, 'property', propertyId, params] as const,
};

export function useOwnerAnalyticsSummaryQuery(params?: { from?: string; to?: string }) {
  return useQuery<OwnerSummaryDto>({
    queryKey: analyticsKeys.summary(params),
    queryFn: ({ signal }) => analyticsApi.getOwnerSummary(params, signal),
  });
}

export function usePropertyAnalyticsQuery(
  propertyId: string,
  params?: { from?: string; to?: string; granularity?: 'day' | 'week' },
) {
  return useQuery<PropertyAnalyticsDto>({
    queryKey: analyticsKeys.property(propertyId, params),
    queryFn: ({ signal }) => analyticsApi.getPropertyAnalytics(propertyId, params, signal),
    enabled: Boolean(propertyId),
  });
}
