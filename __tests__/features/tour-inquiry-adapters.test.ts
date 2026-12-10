import { resetDB } from '@/api/mock/db';
import { useDevSettingsStore } from '@/stores/dev-settings';
import { tourDtoToViewModel, generateTourSlotOptions } from '@/features/tours/mappers';
import { mockToursApi } from '@/features/tours/api';
import { threadDtoToViewModel } from '@/features/inquiries/mappers';
import { mockInquiriesApi } from '@/features/inquiries/api';
import { mockNotificationsApi } from '@/features/notifications/api';
import { mockBookingsApi } from '@/features/bookings/api';

describe('tours, inquiries, notifications, and bookings mock adapters', () => {
  beforeEach(() => {
    useDevSettingsStore.getState().setMockLatency(0);
    resetDB();
  });

  it('generates valid IST half-hour/hour tour slots >= 2h in the future', () => {
    const now = new Date('2026-11-10T04:00:00.000Z'); // 09:30 AM IST
    const slots = generateTourSlotOptions(now);

    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      expect(slot.iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:(00|30):00\+05:30$/);
      expect(new Date(slot.iso).getTime() - now.getTime()).toBeGreaterThanOrEqual(2 * 3600 * 1000);
    }
  });

  it('creates, confirms, and cancels mock tours cleanly with address consistency', async () => {
    const list = await mockToursApi.getTours({ role: 'student' });
    expect(list.items.length).toBeGreaterThanOrEqual(2);

    const firstDetail = await mockToursApi.getTour('tour-1');
    expect(firstDetail.property.citySlug).toBe('bengaluru');
    expect(firstDetail.property.address?.line1).toContain('Bengaluru');

    const created = await mockToursApi.createTour({
      propertyId: 'property-1',
      mode: 'video',
      proposedSlots: ['2026-12-01T11:00:00+05:30'],
      note: 'Want a quick walkthrough',
    });
    expect(created.status).toBe('requested');

    const confirmed = await mockToursApi.actOnTour(created.id, {
      action: 'confirm',
      slot: '2026-12-01T11:00:00+05:30',
      meetingLink: 'https://meet.google.com/abc-defg-hij',
    });
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.meetingLink).toBe('https://meet.google.com/abc-defg-hij');

    const vm = tourDtoToViewModel(confirmed);
    expect(vm.modeLabel).toBe('Video Tour');
    expect(vm.canCancel).toBe(true);

    const cancelled = await mockToursApi.actOnTour(created.id, { action: 'cancel' });
    expect(cancelled.status).toBe('cancelled');
    expect(tourDtoToViewModel(cancelled).canCancel).toBe(false);
  });

  it('starts inquiry thread, sends messages, marks read, and maps ThreadDto', async () => {
    const started = await mockInquiriesApi.startInquiry({
      propertyId: 'property-3',
      text: 'Is two-wheeler parking available?',
    });
    expect(started.propertyId).toBe('property-3');

    const vm = threadDtoToViewModel(started);
    expect(vm.lastMessageText).toContain('parking');

    const sent = await mockInquiriesApi.sendMessage(started.id, {
      text: 'Also, what is the notice period?',
    });
    expect(sent.text).toBe('Also, what is the notice period?');

    const page = await mockInquiriesApi.getMessages(started.id);
    expect(page.items[0]?.text).toBe('Also, what is the notice period?');

    const readThread = await mockInquiriesApi.markThreadRead(started.id);
    expect(readThread.unreadCount).toBe(0);
  });

  it('tracks accurate notification unreadCount on read and read-all', async () => {
    const initial = await mockNotificationsApi.getNotifications();
    expect(initial.unreadCount).toBe(1);
    expect(initial.items.length).toBe(2);

    await mockNotificationsApi.markAllRead();
    const afterAll = await mockNotificationsApi.getNotifications();
    expect(afterAll.unreadCount).toBe(0);
  });

  it('maps owner booking actions cleanly in mockBookingsApi', async () => {
    const ownerPage = await mockBookingsApi.getOwnerBookings();
    expect(ownerPage.items.length).toBeGreaterThanOrEqual(1);

    const pendingBooking = (await mockBookingsApi.getBookings()).items.find(
      (b) => b.status === 'pending',
    );
    expect(pendingBooking).toBeDefined();

    const approved = await mockBookingsApi.actOnBooking(pendingBooking!.id, {
      action: 'approve',
    });
    expect(approved.status).toBe('approved');
  });
});
