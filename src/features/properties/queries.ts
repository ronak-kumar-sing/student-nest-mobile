import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import type { Page } from '@/api/http';
import { getNextPageParam } from '@/api/pagination';
import { queryKeyRoots } from '@/api/query-keys';
import { propertiesApi } from './api';
import type {
  CreatePropertyDto,
  PropertyActionDto,
  PropertyOwnerDto,
  PropertyPublicDto,
} from './types';

export const propertyKeys = {
  all: [queryKeyRoots.properties] as const,
  detail: (id: string) => [...propertyKeys.all, 'detail', id] as const,
  mine: (params?: { status?: string }) => [...propertyKeys.all, 'mine', params] as const,
};

export function usePropertyQuery(id: string) {
  return useQuery<PropertyPublicDto>({
    queryKey: propertyKeys.detail(id),
    queryFn: ({ signal }) => propertiesApi.getProperty(id, signal),
    enabled: Boolean(id),
  });
}

export function useMyListingsQuery(params?: { status?: string; limit?: number }) {
  return useInfiniteQuery<
    Page<PropertyOwnerDto>,
    Error,
    InfiniteData<Page<PropertyOwnerDto>, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: propertyKeys.mine(params),
    queryFn: ({ pageParam, signal }) =>
      propertiesApi.getMyListings(
        {
          ...params,
          cursor: pageParam,
        },
        signal,
      ),
    initialPageParam: null,
    getNextPageParam: (lastPage) => getNextPageParam(lastPage),
  });
}

export function useCreatePropertyMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      data,
      idempotencyKey,
    }: {
      data: CreatePropertyDto;
      idempotencyKey?: string;
    }) => propertiesApi.createProperty(data, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: propertyKeys.mine() });
    },
  });
}

export function usePropertyActionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: PropertyActionDto }) =>
      propertiesApi.actOnProperty(id, action),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: propertyKeys.mine() });
      void queryClient.invalidateQueries({ queryKey: propertyKeys.detail(updated.id) });
    },
  });
}
