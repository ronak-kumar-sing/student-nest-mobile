import { http, type QueryValue } from '@/api/http';
import { bindTransport } from '@/api/transport';
import { getDB, type MockNotification } from '@/api/mock/db';
import { simulateLatency } from '@/api/mock/latency';
import { createMockError, getInjectedError, shouldInjectError } from '@/api/mock/errors';
import { ErrorCodes } from '@/api/errors';
import { getMockCurrentUserId } from '@/api/mock/adapters';
import { useSessionStore } from '@/stores/session';
import type {
  NotificationDto,
  NotificationPageDto,
  NotificationReadDto,
  ReadAllResultDto,
} from './types';

export interface NotificationsApi {
  getNotifications(
    params?: { unreadOnly?: boolean; cursor?: string | null; limit?: number },
    signal?: AbortSignal,
  ): Promise<NotificationPageDto>;
  markRead(id: string, signal?: AbortSignal): Promise<NotificationReadDto>;
  markAllRead(signal?: AbortSignal): Promise<ReadAllResultDto>;
}

// ─── HTTP Implementation ────────────────────────────────────────────

export const httpNotificationsApi: NotificationsApi = {
  async getNotifications(params, signal) {
    const response = await http.get<NotificationPageDto>('/v1/notifications', {
      query: {
        unreadOnly: params?.unreadOnly ?? undefined,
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
      unreadCount: response.unreadCount ?? 0,
    };
  },

  async markRead(id, signal) {
    return http.post<NotificationReadDto>(
      `/v1/notifications/${encodeURIComponent(id)}/read`,
      {},
      { signal, auth: 'required' },
    );
  },

  async markAllRead(signal) {
    return http.post<ReadAllResultDto>(
      '/v1/notifications/read-all',
      {},
      { signal, auth: 'required' },
    );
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

function mapMockNotificationType(type: MockNotification['type']): NotificationDto['type'] {
  switch (type) {
    case 'booking':
      return 'booking_approved';
    case 'tour':
      return 'tour_confirmed';
    case 'message':
      return 'new_message';
    default:
      return 'listing_approved';
  }
}

function mockNotifToDto(n: MockNotification): NotificationDto {
  return {
    id: n.id,
    type: mapMockNotificationType(n.type),
    title: n.title,
    body: n.body,
    data: {
      entity: n.type,
      id: n.id,
      deepLink: n.deepLink ?? '',
    },
    read: n.read,
    readAt: n.read ? n.createdAt : null,
    createdAt: n.createdAt,
  };
}

// ─── Mock Implementation ────────────────────────────────────────────

export const mockNotificationsApi: NotificationsApi = {
  async getNotifications(params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const role = useSessionStore.getState().role === 'owner' ? 'owner' : 'student';
    const uid = getMockCurrentUserId(role);

    const userNotifs = db.notifications
      .filter((n) => n.userId === uid || (role === 'student' && n.userId === 'student-1'))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unreadCount = userNotifs.filter((n) => !n.read).length;
    const list = params?.unreadOnly ? userNotifs.filter((n) => !n.read) : userNotifs;

    const limit = params?.limit ?? 20;
    const offset = decodeCursor(params?.cursor);
    const paged = list.slice(offset, offset + limit);
    const hasMore = offset + limit < list.length;

    return {
      items: paged.map(mockNotifToDto),
      nextCursor: hasMore ? encodeCursor(offset + limit) : null,
      hasMore,
      unreadCount,
    };
  },

  async markRead(id, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const target = db.notifications.find((n) => n.id === id);
    if (!target) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Notification not found');
    }
    target.read = true;
    return {
      id: target.id,
      readAt: new Date().toISOString(),
    };
  },

  async markAllRead(_signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    let updated = 0;
    for (const n of db.notifications) {
      if (!n.read) {
        n.read = true;
        updated++;
      }
    }
    return {
      updated,
      hasMore: false,
    };
  },
};

export const notificationsApi = bindTransport('notifications', {
  mock: mockNotificationsApi,
  http: httpNotificationsApi,
});
