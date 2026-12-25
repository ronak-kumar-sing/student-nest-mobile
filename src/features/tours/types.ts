import type { Schemas } from '@/api/http/types';

export type TourDto = Schemas['TourDto'];
export type CreateTourDto = Schemas['CreateTourDto'];
export type TourActionDto = Schemas['TourActionDto'];
export type TourPropertyDto = Schemas['TourPropertyDto'];
export type TourContactDto = Schemas['TourContactDto'];

export interface TourViewModel {
  id: string;
  status: TourDto['status'];
  statusLabel: string;
  mode: TourDto['mode'];
  modeLabel: string;
  propertyId: string;
  propertyTitle: string;
  coverImage: string;
  locality: string;
  citySlug: string;
  addressLine?: string;
  proposedSlots: string[];
  proposedBy: TourDto['proposedBy'];
  scheduledAt?: string;
  meetingLink?: string;
  note?: string;
  contactPhone?: string;
  createdAt: string;
  updatedAt: string;
  canCancel: boolean;
}
