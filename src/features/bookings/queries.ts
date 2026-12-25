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
import { getErrorTranslation } from '@/api/errors';
import { toast } from '@/components/ui/toast';
import i18n from '@/i18n';
import { bookingsApi } from './api';
import type {
  BookingActionDto,
  BookingDto,
  CreateBookingDto,
  OwnerBookingDto,
} from './types';

export const bookingKeys = {
  all: [queryKeyRoots.bookings] as const,
  list: (params?: { status?: string }) => [...bookingKeys.all, 'list', params] as const,
  ownerList: (params?: { status?: string; propertyId?: string }) =>
    [...bookingKeys.all, 'owner-list', params] as const,
  detail: (id: string) => [...bookingKeys.all, 'detail', id] as const,
};

export function useInfiniteBookingsQuery(params?: { status?: string; limit?: number }) {
  return useInfiniteQuery<
    Page<BookingDto>,
    Error,
    InfiniteData<Page<BookingDto>, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: bookingKeys.list(params),
    queryFn: ({ pageParam, signal }) =>
      bookingsApi.getBookings(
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

export function useInfiniteOwnerBookingsQuery(params?: {
  status?: string;
  propertyId?: string;
  limit?: number;
}) {
  return useInfiniteQuery<
    Page<OwnerBookingDto>,
    Error,
    InfiniteData<Page<OwnerBookingDto>, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: bookingKeys.ownerList({ status: params?.status, propertyId: params?.propertyId }),
    queryFn: ({ pageParam, signal }) =>
      bookingsApi.getOwnerBookings(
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

export function useBookingQuery(id: string) {
  return useQuery<BookingDto>({
    queryKey: bookingKeys.detail(id),
    queryFn: ({ signal }) => bookingsApi.getBooking(id, signal),
    enabled: Boolean(id),
  });
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      data,
      idempotencyKey,
    }: {
      data: CreateBookingDto;
      idempotencyKey?: string;
    }) => bookingsApi.createBooking(data, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bookingKeys.all });
    },
  });
}

export function useBookingActionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: BookingActionDto;
    }) => bookingsApi.actOnBooking(id, action),
    onSuccess: (updated) => {
      queryClient.setQueryData(bookingKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      void queryClient.invalidateQueries({ queryKey: [queryKeyRoots.analytics] });
      void queryClient.invalidateQueries({ queryKey: [queryKeyRoots.properties] });
    },
    onError: (err) => {
      const { key, values } = getErrorTranslation(err);
      toast.error(i18n.t(key, values));
    },
  });
}
