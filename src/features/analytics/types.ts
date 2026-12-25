import type { Schemas } from '@/api/http/types';

export type OwnerSummaryDto = Schemas['OwnerSummaryDto'];
export type PropertyAnalyticsDto = Schemas['PropertyAnalyticsDto'];
export type AnalyticsSeriesPointDto = Schemas['SeriesPointDto'];

export interface OwnerAnalyticsViewModel {
  rangeLabel: string;
  activeListings: number;
  totals: {
    views: number;
    favorites: number;
    inquiries: number;
    tours: number;
    bookingRequests: number;
    bookingsApproved: number;
  };
  trends: {
    viewsLabel: string | null;
    inquiriesLabel: string | null;
    toursLabel: string | null;
    bookingsApprovedLabel: string | null;
  };
  conversion: {
    viewToInquiryPct: string;
    viewToTourPct: string;
    viewToBookingPct: string;
    approvalRatePct: string;
  };
  response: {
    bookingRatePct: string;
    bookingAvgMinsLabel: string;
    messageRatePct: string;
    messageAvgMinsLabel: string;
  };
  series: {
    date: string;
    shortLabel: string;
    views: number;
    inquiries: number;
    tours: number;
    bookingRequests: number;
  }[];
}
