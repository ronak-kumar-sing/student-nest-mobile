import type { Schemas } from '@/api/http/types';

export type ThreadDto = Schemas['ThreadDto'];
export type MessageDto = Schemas['MessageDto'];
export type StartInquiryDto = Schemas['StartInquiryDto'];
export type SendMessageDto = Schemas['SendMessageDto'];
export type ThreadActionDto = Schemas['ThreadActionDto'];

export interface ThreadViewModel {
  id: string;
  propertyId: string;
  propertyTitle: string;
  counterpartId: string;
  counterpartName: string;
  counterpartAvatarUrl: string | null;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
  status: ThreadDto['status'];
  blockedByMe: boolean;
  updatedAt: string;
}
