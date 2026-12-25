import type { OwnerAnalyticsViewModel, OwnerSummaryDto } from './types';

export function bpsToPercentLabel(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || isNaN(bps)) return '—';
  return `${(bps / 100).toFixed(1)}%`;
}

export function formatChangeBps(bps: number | null | undefined): string | null {
  if (bps === null || bps === undefined || isNaN(bps)) return null;
  const pct = bps / 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(0)}%`;
}

export function formatAvgResponseMins(mins: number | null | undefined): string {
  if (mins === null || mins === undefined || isNaN(mins)) return '—';
  if (mins < 60) return `${Math.round(mins)}m`;
  const hrs = mins / 60;
  return `${hrs.toFixed(1)}h`;
}

export function getAnalyticsDateRange(days: 7 | 30 | 90, now: Date = new Date()): {
  from: string;
  to: string;
} {
  // Backend caps `to` at yesterday in IST
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const yesterday = new Date(
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() - 1),
  );
  const fromDate = new Date(yesterday.getTime() - (days - 1) * 86400000);

  return {
    from: fromDate.toISOString().slice(0, 10),
    to: yesterday.toISOString().slice(0, 10),
  };
}

export function ownerSummaryDtoToViewModel(dto: OwnerSummaryDto): OwnerAnalyticsViewModel {
  const series = (dto.series ?? []).map((pt) => {
    const [, mm, dd] = pt.date.split('-');
    return {
      date: pt.date,
      shortLabel: dd && mm ? `${dd}/${mm}` : pt.date,
      views: pt.views,
      inquiries: pt.inquiries,
      tours: pt.tours,
      bookingRequests: pt.bookingRequests,
    };
  });

  return {
    rangeLabel: `${dto.range.from} → ${dto.range.to}`,
    activeListings: dto.listings,
    totals: dto.totals,
    trends: {
      viewsLabel: formatChangeBps(dto.changeBps.views),
      inquiriesLabel: formatChangeBps(dto.changeBps.inquiries),
      toursLabel: formatChangeBps(dto.changeBps.tours),
      bookingsApprovedLabel: formatChangeBps(dto.changeBps.bookingsApproved),
    },
    conversion: {
      viewToInquiryPct: bpsToPercentLabel(dto.conversion.viewToInquiryBps),
      viewToTourPct: bpsToPercentLabel(dto.conversion.viewToTourBps),
      viewToBookingPct: bpsToPercentLabel(dto.conversion.viewToBookingBps),
      approvalRatePct: bpsToPercentLabel(dto.conversion.bookingRequestToApprovedBps),
    },
    response: {
      bookingRatePct: bpsToPercentLabel(dto.response.bookingResponseRateBps),
      bookingAvgMinsLabel: formatAvgResponseMins(dto.response.bookingAvgResponseMins),
      messageRatePct: bpsToPercentLabel(dto.response.messageResponseRateBps),
      messageAvgMinsLabel: formatAvgResponseMins(dto.response.messageAvgResponseMins),
    },
    series,
  };
}
