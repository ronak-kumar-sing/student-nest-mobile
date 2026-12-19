import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import type { Page } from '@/api/http';
import { getNextPageParam } from '@/api/pagination';
import { queryKeyRoots } from '@/api/query-keys';
import { getErrorCode, getErrorMessage } from '@/api/errors';
import { toast } from '@/components/ui/toast';
import i18n from '@/i18n';
import { inquiriesApi } from './api';
import type {
  MessageDto,
  SendMessageDto,
  StartInquiryDto,
  ThreadActionDto,
  ThreadDto,
} from './types';

export const inquiryKeys = {
  all: [queryKeyRoots.inquiries] as const,
  threads: () => [...inquiryKeys.all, 'threads'] as const,
  messages: (threadId: string) => [...inquiryKeys.all, 'messages', threadId] as const,
};

export function useInfiniteThreadsQuery(limit: number = 20) {
  return useInfiniteQuery<
    Page<ThreadDto>,
    Error,
    InfiniteData<Page<ThreadDto>, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: inquiryKeys.threads(),
    queryFn: ({ pageParam, signal }) =>
      inquiriesApi.getThreads({ cursor: pageParam, limit }, signal),
    initialPageParam: null,
    getNextPageParam: (lastPage) => getNextPageParam(lastPage),
  });
}

export function useInfiniteThreadMessagesQuery(threadId: string, limit: number = 50) {
  return useInfiniteQuery<
    Page<MessageDto>,
    Error,
    InfiniteData<Page<MessageDto>, string | null>,
    readonly unknown[],
    string | null
  >({
    queryKey: inquiryKeys.messages(threadId),
    queryFn: ({ pageParam, signal }) =>
      inquiriesApi.getMessages(threadId, { cursor: pageParam, limit }, signal),
    initialPageParam: null,
    getNextPageParam: (lastPage) => getNextPageParam(lastPage),
    enabled: Boolean(threadId),
    refetchInterval: 8000,
  });
}

export function useStartInquiryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      data,
      idempotencyKey,
    }: {
      data: StartInquiryDto;
      idempotencyKey?: string;
    }) => inquiriesApi.startInquiry(data, idempotencyKey),
    onSuccess: (thread) => {
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.threads() });
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.messages(thread.id) });
    },
    onError: (err) => {
      toast.error(i18n.t(getErrorMessage(getErrorCode(err))));
    },
  });
}

export function useSendMessageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      threadId,
      data,
      idempotencyKey,
    }: {
      threadId: string;
      data: SendMessageDto;
      idempotencyKey?: string;
    }) => inquiriesApi.sendMessage(threadId, data, idempotencyKey),
    onSuccess: (_msg, { threadId }) => {
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.messages(threadId) });
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.threads() });
    },
    onError: (err) => {
      toast.error(i18n.t(getErrorMessage(getErrorCode(err))));
    },
  });
}

export function useMarkThreadReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (threadId: string) => inquiriesApi.markThreadRead(threadId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.threads() });
    },
  });
}

export function useThreadActionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ threadId, action }: { threadId: string; action: ThreadActionDto }) =>
      inquiriesApi.actOnThread(threadId, action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inquiryKeys.threads() });
    },
    onError: (err) => {
      toast.error(i18n.t(getErrorMessage(getErrorCode(err))));
    },
  });
}
