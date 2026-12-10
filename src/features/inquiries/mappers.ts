import type { ThreadDto, ThreadViewModel } from './types';

export function threadDtoToViewModel(dto: ThreadDto): ThreadViewModel {
  return {
    id: dto.id,
    propertyId: dto.propertyId,
    propertyTitle: dto.property.title,
    counterpartId: dto.counterpart.id,
    counterpartName: dto.counterpart.displayName,
    counterpartAvatarUrl: dto.counterpart.avatarUrl,
    lastMessageText: dto.lastMessage.text,
    lastMessageAt: dto.lastMessage.at,
    unreadCount: dto.unreadCount ?? 0,
    status: dto.status,
    blockedByMe: dto.blockedByMe,
    updatedAt: dto.updatedAt,
  };
}
