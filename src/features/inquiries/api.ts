import { createIdempotencyKey, http, type Page, type QueryValue } from '@/api/http';
import { bindTransport } from '@/api/transport';
import { addInquiryMessage, getDB, type MockInquiry } from '@/api/mock/db';
import { simulateLatency } from '@/api/mock/latency';
import { createMockError, getInjectedError, shouldInjectError } from '@/api/mock/errors';
import { ErrorCodes } from '@/api/errors';
import { getMockCurrentUserId } from '@/api/mock/adapters';
import { useSessionStore } from '@/stores/session';
import type {
  MessageDto,
  SendMessageDto,
  StartInquiryDto,
  ThreadActionDto,
  ThreadDto,
} from './types';

export interface InquiriesApi {
  getThreads(
    params?: { cursor?: string | null; limit?: number },
    signal?: AbortSignal,
  ): Promise<Page<ThreadDto>>;
  startInquiry(
    input: StartInquiryDto,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<ThreadDto>;
  getMessages(
    threadId: string,
    params?: { cursor?: string | null; limit?: number },
    signal?: AbortSignal,
  ): Promise<Page<MessageDto>>;
  sendMessage(
    threadId: string,
    input: SendMessageDto,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<MessageDto>;
  markThreadRead(threadId: string, signal?: AbortSignal): Promise<ThreadDto>;
  actOnThread(
    threadId: string,
    action: ThreadActionDto,
    signal?: AbortSignal,
  ): Promise<ThreadDto>;
}

// ─── HTTP Implementation ────────────────────────────────────────────

export const httpInquiriesApi: InquiriesApi = {
  async getThreads(params, signal) {
    const response = await http.get<Page<ThreadDto>>('/v1/inquiries', {
      query: {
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

  async startInquiry(input, idempotencyKey, signal) {
    return http.post<ThreadDto>('/v1/inquiries', input, {
      idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
      signal,
      auth: 'required',
    });
  },

  async getMessages(threadId, params, signal) {
    const response = await http.get<Page<MessageDto>>(
      `/v1/inquiries/${encodeURIComponent(threadId)}/messages`,
      {
        query: {
          cursor: params?.cursor ?? undefined,
          limit: params?.limit ?? undefined,
        } as Record<string, QueryValue>,
        signal,
        auth: 'required',
      },
    );

    return {
      items: response.items,
      nextCursor: typeof response.nextCursor === 'string' ? response.nextCursor : null,
      hasMore: response.hasMore,
    };
  },

  async sendMessage(threadId, input, idempotencyKey, signal) {
    return http.post<MessageDto>(
      `/v1/inquiries/${encodeURIComponent(threadId)}/messages`,
      input,
      {
        idempotencyKey: idempotencyKey ?? createIdempotencyKey(),
        signal,
        auth: 'required',
      },
    );
  },

  async markThreadRead(threadId, signal) {
    return http.post<ThreadDto>(
      `/v1/inquiries/${encodeURIComponent(threadId)}/read`,
      {},
      { signal, auth: 'required' },
    );
  },

  async actOnThread(threadId, action, signal) {
    return http.post<ThreadDto>(
      `/v1/inquiries/${encodeURIComponent(threadId)}/actions`,
      action,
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

function getCurrentMockRole(): 'student' | 'owner' {
  return useSessionStore.getState().role === 'owner' ? 'owner' : 'student';
}

function mockInquiryToThreadDto(inquiry: MockInquiry): ThreadDto {
  const db = getDB();
  const role = getCurrentMockRole();
  const property = db.properties.find((p) => p.id === inquiry.propertyId);
  const counterpartId = role === 'owner' ? inquiry.studentId : inquiry.ownerId;
  const counterpartUser = db.users.find((u) => u.id === counterpartId);
  const lastRaw = inquiry.messages[inquiry.messages.length - 1];

  return {
    id: inquiry.id,
    propertyId: inquiry.propertyId,
    studentId: inquiry.studentId,
    ownerId: inquiry.ownerId,
    property: {
      id: inquiry.propertyId,
      title: property?.title ?? 'Student Room',
      coverImage: property?.images[0] ?? '',
    },
    counterpart: {
      id: counterpartId,
      displayName: counterpartUser?.displayName ?? (role === 'owner' ? 'Student' : 'Verified Owner'),
      avatarUrl: counterpartUser?.avatarUrl ?? null,
    },
    lastMessage: {
      text: (lastRaw?.text ?? inquiry.lastMessage).slice(0, 120),
      senderId: lastRaw?.senderId ?? inquiry.studentId,
      at: lastRaw?.createdAt ?? inquiry.updatedAt,
    },
    unreadCount: inquiry.unreadCount,
    status: inquiry.status ?? 'open',
    blockedByMe: Boolean(inquiry.blockedByMe),
    createdAt: inquiry.messages[0]?.createdAt ?? inquiry.updatedAt,
    updatedAt: inquiry.updatedAt,
  };
}

// ─── Mock Implementation ────────────────────────────────────────────

export const mockInquiriesApi: InquiriesApi = {
  async getThreads(params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const role = getCurrentMockRole();
    const uid = getMockCurrentUserId(role);

    const mine = db.inquiries
      .filter((t) => (role === 'owner' ? t.ownerId === uid : t.studentId === uid))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const limit = params?.limit ?? 20;
    const offset = decodeCursor(params?.cursor);
    const paged = mine.slice(offset, offset + limit);
    const hasMore = offset + limit < mine.length;

    return {
      items: paged.map(mockInquiryToThreadDto),
      nextCursor: hasMore ? encodeCursor(offset + limit) : null,
      hasMore,
    };
  },

  async startInquiry(input, _idempotencyKey, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const property = db.properties.find((p) => p.id === input.propertyId);
    if (!property) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Property not found');
    }

    const studentId = getMockCurrentUserId('student');
    const now = new Date().toISOString();
    const trimmed = input.text.trim();

    let thread = db.inquiries.find(
      (t) => t.propertyId === input.propertyId && t.studentId === studentId,
    );

    const msg = {
      id: `msg-${Date.now()}`,
      senderId: studentId,
      text: trimmed,
      createdAt: now,
    };

    if (thread) {
      addInquiryMessage(thread.id, msg);
    } else {
      thread = {
        id: `${input.propertyId}_${studentId}`,
        propertyId: input.propertyId,
        studentId,
        ownerId: property.ownerId,
        status: 'open',
        blockedByMe: false,
        lastMessage: trimmed,
        updatedAt: now,
        unreadCount: 0,
        messages: [msg],
      };
      db.inquiries.unshift(thread);
    }

    return mockInquiryToThreadDto(thread);
  },

  async getMessages(threadId, params, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const thread = db.inquiries.find((t) => t.id === threadId);
    if (!thread) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Conversation not found');
    }

    // Backend returns newest first
    const ordered = [...thread.messages].reverse();
    const limit = params?.limit ?? 50;
    const offset = decodeCursor(params?.cursor);
    const paged = ordered.slice(offset, offset + limit);
    const hasMore = offset + limit < ordered.length;

    return {
      items: paged.map((m) => ({
        id: m.id,
        threadId: thread.id,
        senderId: m.senderId,
        text: m.text,
        redacted: m.redacted,
        createdAt: m.createdAt,
      })),
      nextCursor: hasMore ? encodeCursor(offset + limit) : null,
      hasMore,
    };
  },

  async sendMessage(threadId, input, _idempotencyKey, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const thread = db.inquiries.find((t) => t.id === threadId);
    if (!thread) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Conversation not found');
    }

    const role = getCurrentMockRole();
    const senderId = getMockCurrentUserId(role);
    const now = new Date().toISOString();
    const msg = {
      id: `msg-${Date.now()}`,
      senderId,
      text: input.text.trim(),
      createdAt: now,
    };

    addInquiryMessage(thread.id, msg);

    return {
      id: msg.id,
      threadId: thread.id,
      senderId: msg.senderId,
      text: msg.text,
      createdAt: msg.createdAt,
    };
  },

  async markThreadRead(threadId, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const thread = db.inquiries.find((t) => t.id === threadId);
    if (!thread) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Conversation not found');
    }
    thread.unreadCount = 0;
    return mockInquiryToThreadDto(thread);
  },

  async actOnThread(threadId, action, _signal) {
    await simulateLatency();
    if (shouldInjectError()) throw getInjectedError();

    const db = getDB();
    const thread = db.inquiries.find((t) => t.id === threadId);
    if (!thread) {
      throw createMockError(404, ErrorCodes.NOT_FOUND, 'Conversation not found');
    }

    if (action.action === 'close') {
      thread.status = 'closed';
    } else if (action.action === 'block') {
      thread.status = 'blocked';
      thread.blockedByMe = true;
    } else if (action.action === 'unblock') {
      thread.status = 'open';
      thread.blockedByMe = false;
    }

    return mockInquiryToThreadDto(thread);
  },
};

export const inquiriesApi = bindTransport('inquiries', {
  mock: mockInquiriesApi,
  http: httpInquiriesApi,
});
