import type { TourDto, TourViewModel } from './types';
import { getCityDisplayName } from '@/lib/city';

export const TOUR_STATUS_LABELS: Record<TourDto['status'], string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  declined: 'Declined',
  no_show: 'No Show',
  expired: 'Expired',
};

export function tourDtoToViewModel(dto: TourDto): TourViewModel {
  const statusLabel = TOUR_STATUS_LABELS[dto.status] ?? dto.status;
  const modeLabel = dto.mode === 'video' ? 'Video Tour' : 'In-person Visit';

  const addressLine = dto.property.address?.line1
    ? `${dto.property.address.line1}, ${dto.property.address.locality}, ${dto.property.address.city}`
    : `${dto.property.locality}, ${getCityDisplayName(dto.property.citySlug)}`;

  return {
    id: dto.id,
    status: dto.status,
    statusLabel,
    mode: dto.mode,
    modeLabel,
    propertyId: dto.propertyId,
    propertyTitle: dto.property.title,
    coverImage: dto.property.coverImage ?? '',
    locality: dto.property.locality,
    citySlug: dto.property.citySlug,
    addressLine,
    proposedSlots: dto.proposedSlots ?? [],
    proposedBy: dto.proposedBy,
    scheduledAt: dto.scheduledAt,
    meetingLink: dto.meetingLink,
    note: dto.note,
    contactPhone: dto.contact?.phone,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    canCancel: dto.status === 'requested' || dto.status === 'confirmed',
  };
}

export interface TourSlotOption {
  iso: string;
  label: string;
}

/**
 * Generates valid IST (+05:30) tour slots on the hour or half-hour,
 * strictly between 2 hours and 30 days from `now` to satisfy backend SLOT_INVALID rules.
 */
export function generateTourSlotOptions(now: Date = new Date()): TourSlotOption[] {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const minTimeMs = now.getTime() + 3 * 60 * 60 * 1000; // >= 3h from now
  const slots: TourSlotOption[] = [];

  const candidateHours = [
    { h: 11, m: 0, label: '11:00 AM' },
    { h: 16, m: 30, label: '4:30 PM' },
    { h: 18, m: 0, label: '6:00 PM' },
  ];

  const istNow = new Date(now.getTime() + istOffsetMs);
  const baseUtcMidnightMs = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate(),
  );

  for (let dayOffset = 0; dayOffset <= 4; dayOffset++) {
    const dayDate = new Date(baseUtcMidnightMs + dayOffset * 86400000);
    const yyyy = dayDate.getUTCFullYear();
    const mm = String(dayDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dayDate.getUTCDate()).padStart(2, '0');

    const dayLabel =
      dayOffset === 0
        ? 'Today'
        : dayOffset === 1
          ? 'Tomorrow'
          : dayDate.toLocaleDateString('en-IN', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              timeZone: 'UTC',
            });

    for (const ch of candidateHours) {
      const hh = String(ch.h).padStart(2, '0');
      const min = String(ch.m).padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:00+05:30`;
      const slotMs = new Date(iso).getTime();

      if (slotMs >= minTimeMs && slots.length < 6) {
        slots.push({
          iso,
          label: `${dayLabel}, ${ch.label}`,
        });
      }
    }
  }

  return slots;
}
