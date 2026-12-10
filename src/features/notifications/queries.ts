import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { getNextPageParam } from '@/api/pagination';
import { queryKeyRoots } from '@/api/query-keys';
import { notificationsApi } from './api';
import type { NotificationPageDto } from './types';

export const notificationKeys = {
  all: [queryKeyRoots.notifications] as const,
  list: (unreadOnly?: boolean) => [...notificationKeys.all, 'list', Boolean(unreadOnly)] as const,
};

export function useInfiniteNotificationsQuery(unreadOnly: boolean = false) {
  return useInfiniteQuery<
    NotificationPageDto,
    Error,
    InfiniteData<NotificationPageDto, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: notificationKeys.list(unreadOnly),
    queryFn: ({ pageParam, signal }) =>
      notificationsApi.getNotifications(
        { unreadOnly, cursor: pageParam, limit: 20 },
        signal,
      ),
    initialPageParam: null,
    getNextPageParam: (lastPage) => getNextPageParam(lastPage),
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
