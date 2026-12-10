import {
  bpsToPercentLabel,
  formatAvgResponseMins,
  formatChangeBps,
  getAnalyticsDateRange,
  ownerSummaryDtoToViewModel,
} from '@/features/analytics/mappers';
import { ownerBookingDtoToViewModel } from '@/features/bookings/mappers';
import type { OwnerSummaryDto } from '@/features/analytics/types';
import type { OwnerBookingDto } from '@/features/bookings/types';

describe('owner analytics & booking mappers', () => {
  describe('analytics formatters and summary mapper', () => {
    it('formats basis points and response durations cleanly', () => {
      expect(bpsToPercentLabel(422)).toBe('4.2%');
      expect(bpsToPercentLabel(null)).toBe('—');
      expect(formatChangeBps(1500)).toBe('+15%');
      expect(formatChangeBps(-300)).toBe('-3%');
      expect(formatChangeBps(null)).toBeNull();
      expect(formatAvgResponseMins(42)).toBe('42m');
      expect(formatAvgResponseMins(90)).toBe('1.5h');
      expect(formatAvgResponseMins(undefined)).toBe('—');
    });

    it('computes IST date range capped at yesterday', () => {
      // 2026-11-10T10:00:00Z -> 2026-11-10 15:30 IST -> yesterday is 2026-11-09
      const now = new Date('2026-11-10T10:00:00.000Z');
      const range = getAnalyticsDateRange(7, now);
      expect(range.to).toBe('2026-11-09');
      expect(range.from).toBe('2026-11-03');
    });

    it('maps OwnerSummaryDto to OwnerAnalyticsViewModel', () => {
      const dto: OwnerSummaryDto = {
        range: { from: '2026-11-03', to: '2026-11-09' },
        previousRange: { from: '2026-10-27', to: '2026-11-02' },
        listings: 3,
        totals: {
          views: 240,
          favorites: 21,
          inquiries: 12,
          tours: 6,
          bookingRequests: 4,
          bookingsApproved: 2,
        },
        previousTotals: {
          views: 200,
          favorites: 18,
          inquiries: 10,
          tours: 5,
          bookingRequests: 3,
          bookingsApproved: 1,
        },
        changeBps: {
          views: 2000,
          favorites: 1667,
          inquiries: 2000,
          tours: 2000,
          bookingRequests: 3333,
          bookingsApproved: 10000,
        },
        conversion: {
          viewToInquiryBps: 500,
          viewToTourBps: 250,
          viewToBookingRequestBps: 167,
          bookingRequestToApprovedBps: 5000,
          viewToBookingBps: 83,
        },
        response: {
          bookingResponseRateBps: 9500,
          bookingAvgResponseMins: 35,
          messageResponseRateBps: 9800,
          messageAvgResponseMins: 15,
        },
        series: [
          {
            date: '2026-11-09',
            views: 42,
            favorites: 4,
            inquiries: 3,
            tours: 1,
            bookingRequests: 1,
            bookingsApproved: 1,
          },
        ],
      };

      const vm = ownerSummaryDtoToViewModel(dto);
      expect(vm.activeListings).toBe(3);
      expect(vm.trends.viewsLabel).toBe('+20%');
      expect(vm.conversion.viewToInquiryPct).toBe('5.0%');
      expect(vm.conversion.approvalRatePct).toBe('50.0%');
      expect(vm.response.bookingRatePct).toBe('95.0%');
      expect(vm.response.bookingAvgMinsLabel).toBe('35m');
      expect(vm.series[0]?.shortLabel).toBe('09/11');
    });
  });

  describe('ownerBookingDtoToViewModel', () => {
    it('maps student info, trust signals, and integer paise rent', () => {
      const dto: OwnerBookingDto = {
        id: 'bk-1',
        status: 'pending',
        propertyId: 'prop-1',
        studentId: 'stud-1',
        ownerId: 'owner-1',
        property: {
          id: 'prop-1',
          title: 'Sunny Room near IIPS',
          coverImage: '',
          locality: 'Vijay Nagar',
          citySlug: 'indore',
          roomType: 'pg',
        },
        moveInDate: '2026-12-01',
        durationMonths: 6,
        endDate: '2027-06-01',
        occupants: 1,
        agreedRentPaise: 850000,
        agreedDepositPaise: 1700000,
        history: [{ status: 'pending', at: '2026-11-01T10:00:00.000Z', by: 'stud-1' }],
        expiresAt: '2026-11-04T10:00:00.000Z',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z',
        student: {
          id: 'stud-1',
          displayName: 'Rahul Sharma',
          avatarUrl: null,
          role: 'student',
          memberSince: '2026-01-01T00:00:00.000Z',
        },
        studentSignals: {
          phoneVerified: true,
          emailVerified: true,
          memberSince: '2026-01-01T00:00:00.000Z',
          completedBookings: 2,
        },
      };

      const vm = ownerBookingDtoToViewModel(dto);
      expect(vm.studentName).toBe('Rahul Sharma');
      expect(vm.phoneVerified).toBe(true);
      expect(vm.emailVerified).toBe(true);
      expect(vm.completedBookings).toBe(2);
      expect(vm.agreedRentPaise).toBe(850000);
      expect(vm.statusLabel).toBe('Pending');
    });
  });
});
