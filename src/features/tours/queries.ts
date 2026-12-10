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
import { getErrorCode, getErrorMessage } from '@/api/errors';
import { toast } from '@/components/ui/toast';
import i18n from '@/i18n';
import { toursApi } from './api';
import type { CreateTourDto, TourActionDto, TourDto } from './types';

export const tourKeys = {
  all: [queryKeyRoots.tours] as const,
  list: (params?: { role?: 'student' | 'owner'; status?: string }) =>
    [...tourKeys.all, 'list', params] as const,
  detail: (id: string) => [...tourKeys.all, 'detail', id] as const,
};

export function useInfiniteToursQuery(params?: {
  role?: 'student' | 'owner';
  status?: string;
  limit?: number;
}) {
  return useInfiniteQuery<
    Page<TourDto>,
    Error,
    InfiniteData<Page<TourDto>, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: tourKeys.list({ role: params?.role, status: params?.status }),
    queryFn: ({ pageParam, signal }) =>
      toursApi.getTours(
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

export function useTourQuery(id: string) {
  return useQuery<TourDto>({
    queryKey: tourKeys.detail(id),
    queryFn: ({ signal }) => toursApi.getTour(id, signal),
    enabled: Boolean(id),
  });
}

export function useCreateTourMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      data,
      idempotencyKey,
    }: {
      data: CreateTourDto;
      idempotencyKey?: string;
    }) => toursApi.createTour(data, idempotencyKey),
    onSuccess: (created) => {
      queryClient.setQueryData(tourKeys.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: tourKeys.all });
    },
    onError: (err) => {
      toast.error(i18n.t(getErrorMessage(getErrorCode(err))));
    },
  });
}

export function useTourActionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: TourActionDto }) =>
      toursApi.actOnTour(id, action),
    onSuccess: (updated) => {
      queryClient.setQueryData(tourKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: tourKeys.all });
    },
    onError: (err) => {
      toast.error(i18n.t(getErrorMessage(getErrorCode(err))));
    },
  });
}
