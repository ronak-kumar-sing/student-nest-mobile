import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ClipboardList,
  CheckCircle2,
  XCircle,
  Calendar,
  ShieldCheck,
  Clock,
  Video,
  X,
} from 'lucide-react-native';
import { rentMessage } from '@/lib/rent-offer';
import { StatusPill } from '@/components/common/status-pill';
import { PriceTag } from '@/components/common/price-tag';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { BookingCardSkeleton } from '@/components/common/list-skeletons';
import { RubberSegment } from '@/components/common/rubber-segment';
import { formatDateOnly, formatIST } from '@/lib/dates';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/ui/toast';
import { useThemeColors } from '@/theme/use-theme-colors';
import { mediumImpact, lightImpact, selectionFeedback } from '@/lib/haptics';
import { flattenPages } from '@/api/pagination';
import { getErrorCode } from '@/api/errors';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import {
  useInfiniteOwnerBookingsQuery,
  useBookingActionMutation,
  ownerBookingDtoToViewModel,
  type OwnerBookingViewModel,
} from '@/features/bookings';
import {
  useInfiniteToursQuery,
  useTourActionMutation,
  tourDtoToViewModel,
  type TourViewModel,
} from '@/features/tours';
import { cn } from '@/lib/cn';

const REJECT_REASONS = [
  { value: 'room_filled', label: 'Room Filled' },
  { value: 'dates_unsuitable', label: 'Dates Unsuitable' },
  { value: 'profile_mismatch', label: 'Profile Mismatch' },
  { value: 'gender_policy', label: 'Gender Policy' },
  { value: 'other', label: 'Other' },
] as const;

export default function OwnerRequestsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [activeTab, setActiveTab] = useState<'bookings' | 'tours'>('bookings');

  // Booking reject modal state
  const [agreed, setAgreed] = useState<Record<string, string>>({});
  const [rejectTarget, setRejectTarget] = useState<OwnerBookingViewModel | null>(null);
  const [rejectReason, setRejectReason] = useState<(typeof REJECT_REASONS)[number]['value']>('room_filled');
  const [rejectNote, setRejectNote] = useState('');

  // Tour confirm modal state
  const [confirmTourTarget, setConfirmTourTarget] = useState<TourViewModel | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [meetingLink, setMeetingLink] = useState('');

  const {
    data: bookingsData,
    isLoading: isBookingsLoading,
    isError: isBookingsError,
    error: bookingsError,
    refetch: refetchBookings,
    isRefetching: isBookingsRefetching,
  } = useInfiniteOwnerBookingsQuery();

  const {
    data: toursData,
    isLoading: isToursLoading,
    isError: isToursError,
    error: toursError,
    refetch: refetchTours,
    isRefetching: isToursRefetching,
  } = useInfiniteToursQuery({ role: 'owner' });

  const bookingActionMutation = useBookingActionMutation();
  const tourActionMutation = useTourActionMutation();

  useRefreshOnFocus(() => {
    void refetchBookings();
    void refetchTours();
  });

  const bookingsList = useMemo(
    () => flattenPages(bookingsData?.pages).map(ownerBookingDtoToViewModel),
    [bookingsData?.pages],
  );

  const toursList = useMemo(
    () => flattenPages(toursData?.pages).map(tourDtoToViewModel),
    [toursData?.pages],
  );

  const handleBookingAction = async (
    bookingId: string,
    action: 'approve' | 'check_in' | 'complete',
  ) => {
    const value = action === 'approve' ? agreed[bookingId] : undefined;
    if (value && !rentMessage('Rent offer', value)) {
      toast.error(t('offers.invalid'));
      return;
    }
    mediumImpact();
    try {
      await bookingActionMutation.mutateAsync({
        id: bookingId,
        action: value ? { action, agreedRentPaise: Number(value)*100 } : { action },
      });
      if (action === 'approve') {
        toast.success('Booking application approved!');
      } else if (action === 'check_in') {
        toast.success('Student checked in!');
      } else {
        toast.success('Stay marked completed!');
      }
    } catch {
      // Handled by mutation onError
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    lightImpact();
    try {
      await bookingActionMutation.mutateAsync({
        id: rejectTarget.id,
        action: {
          action: 'reject',
          reason: rejectReason,
          note: rejectNote.trim() || undefined,
        },
      });
      setRejectTarget(null);
      setRejectNote('');
      toast.info('Booking application declined.');
    } catch {
      // Handled by mutation onError
    }
  };

  const handleConfirmTour = async () => {
    if (!confirmTourTarget || !selectedSlot) return;
    if (confirmTourTarget.mode === 'video' && !meetingLink.trim()) {
      toast.error('Please enter a valid video meeting link (Google Meet, Zoom, WhatsApp)');
      return;
    }

    mediumImpact();
    try {
      await tourActionMutation.mutateAsync({
        id: confirmTourTarget.id,
        action: {
          action: 'confirm',
          slot: selectedSlot,
          meetingLink:
            confirmTourTarget.mode === 'video' ? meetingLink.trim() : undefined,
        },
      });
      setConfirmTourTarget(null);
      setMeetingLink('');
      toast.success('Tour confirmed!');
    } catch {
      // Handled by mutation onError
    }
  };

  const handleDeclineTour = async (tourId: string) => {
    lightImpact();
    try {
      await tourActionMutation.mutateAsync({
        id: tourId,
        action: { action: 'decline', reason: 'Schedule unavailable' },
      });
      toast.info('Tour request declined.');
    } catch {
      // Handled by mutation onError
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="border-b border-border bg-card px-4 py-3">
        <Text className="font-heading text-h2 text-foreground">{t('tabs.requests')}</Text>

        {/* Dynamic RubberSegment */}
        <View className="mt-3">
          <RubberSegment
            items={[
              { value: 'bookings', label: `Applications (${bookingsList.length})` },
              { value: 'tours', label: `Tours (${toursList.length})` },
            ]}
            value={activeTab}
            onChange={(val) => setActiveTab(val as 'bookings' | 'tours')}
            trackColor={colors.muted}
            thumbColor={colors.card}
            textColor={colors.mutedForeground}
            activeTextColor={colors.foreground}
            size="md"
            radius={12}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={activeTab === 'bookings' ? isBookingsRefetching : isToursRefetching}
            onRefresh={() => {
              if (activeTab === 'bookings') {
                void refetchBookings();
              } else {
                void refetchTours();
              }
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {activeTab === 'bookings' ? (
          isBookingsLoading ? (
            <View className="gap-3">
              <BookingCardSkeleton />
              <BookingCardSkeleton />
            </View>
          ) : isBookingsError ? (
            <ErrorState
              code={getErrorCode(bookingsError)}
              onRetry={() => refetchBookings()}
              className="py-12"
            />
          ) : bookingsList.length === 0 ? (
            <EmptyState
              title="No pending booking applications"
              description="When verified students apply for your rooms, review their move-in details and approve them here."
              icon={ClipboardList}
            />
          ) : (
            <View className="gap-3">
              {bookingsList.map((booking) => (
                <View
                  key={booking.id}
                  className="shadow-elevation-1 rounded-xl border border-border bg-card p-4"
                >
                  <View className="mb-2 flex-row items-center justify-between">
                    <StatusPill status={booking.status} />
                    <Text className="font-body text-xs text-muted-foreground">
                      {formatIST(booking.createdAt, 'dd MMM yyyy')}
                    </Text>
                  </View>

                  <View className="mb-1 flex-row items-center gap-2">
                    <Text className="font-body-semibold text-body text-foreground">
                      {booking.studentName}
                    </Text>
                    {booking.phoneVerified && (
                      <View className="flex-row items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 dark:bg-success/15">
                        <ShieldCheck
                          size={11}
                          color={colors.success === '#059669' ? '#065F46' : colors.success}
                        />
                        <Text className="font-body-medium text-[10px] text-emerald-800 dark:text-success">
                          Phone Verified
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text className="mb-2 font-body text-xs text-primary">
                    {booking.propertyTitle}
                  </Text>

                  <View className="mb-3 gap-1.5 rounded-lg bg-muted/50 p-2.5">
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted-foreground">Move-in:</Text>
                      <Text className="font-body-medium text-xs text-foreground">
                        {formatDateOnly(booking.moveInDate)}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted-foreground">Duration:</Text>
                      <Text className="font-body-medium text-xs text-foreground">
                        {booking.durationMonths} months
                      </Text>
                    </View>
                    <View className="flex-row justify-between items-center">
                      <Text className="font-body text-xs text-muted-foreground">
                        Offered Rent:
                      </Text>
                      <PriceTag paise={booking.agreedRentPaise} size="sm" />
                    </View>
                    {booking.status === 'pending' && (
                      <View className="gap-1">
                        <Text className="font-body-medium text-sm text-foreground">{t('offers.agreed')}</Text>
                        <TextInput accessibilityLabel={t('offers.agreed')} keyboardType="number-pad"
                          maxLength={7} value={agreed[booking.id] || ''}
                          placeholder={String(booking.agreedRentPaise / 100)}
                          placeholderTextColor={colors.mutedForeground}
                          onChangeText={(amount) => setAgreed((previous) => ({...previous,[booking.id]:amount}))}
                          className="min-h-11 rounded-xl border border-border bg-background px-3 font-body text-body text-foreground" />
                      </View>
                    )}
                  </View>

                  {booking.status === 'pending' && (
                    <View className="flex-row gap-2 border-t border-border pt-3">
                      <TouchableOpacity
                        onPress={() => {
                          void handleBookingAction(booking.id, 'approve');
                        }}
                        disabled={bookingActionMutation.isPending}
                        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5"
                      >
                        <CheckCircle2 size={16} color={colors.primaryForeground} />
                        <Text className="font-body-semibold text-xs text-primary-foreground">
                          Approve
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => {
                          setRejectTarget(booking);
                          setRejectReason('room_filled');
                          setRejectNote('');
                        }}
                        disabled={bookingActionMutation.isPending}
                        className="flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/50 px-4 py-2.5"
                      >
                        <XCircle size={16} color={colors.destructive} />
                        <Text className="font-body-semibold text-xs text-destructive">
                          Decline
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {booking.status === 'approved' && (
                    <View className="border-t border-border pt-3">
                      <TouchableOpacity
                        onPress={() => {
                          void handleBookingAction(booking.id, 'check_in');
                        }}
                        disabled={bookingActionMutation.isPending}
                        className="flex-row items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5"
                      >
                        <CheckCircle2 size={16} color={colors.primaryForeground} />
                        <Text className="font-body-semibold text-xs text-primary-foreground">
                          Mark Checked In
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {booking.status === 'checked_in' && (
                    <View className="border-t border-border pt-3">
                      <TouchableOpacity
                        onPress={() => {
                          void handleBookingAction(booking.id, 'complete');
                        }}
                        disabled={bookingActionMutation.isPending}
                        className="flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/50 py-2.5"
                      >
                        <CheckCircle2 size={16} color={colors.primary} />
                        <Text className="font-body-semibold text-xs text-foreground">
                          Complete Stay
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )
        ) : isToursLoading ? (
          <View className="gap-3">
            <BookingCardSkeleton />
            <BookingCardSkeleton />
          </View>
        ) : isToursError ? (
          <ErrorState
            code={getErrorCode(toursError)}
            onRetry={() => refetchTours()}
            className="py-12"
          />
        ) : toursList.length === 0 ? (
          <EmptyState
            title="No tour requests"
            description="Students interested in visiting your properties will request slots here."
            icon={Calendar}
          />
        ) : (
          <View className="gap-3">
            {toursList.map((tour) => (
              <View
                key={tour.id}
                className="shadow-elevation-1 rounded-xl border border-border bg-card p-4"
              >
                <View className="mb-2 flex-row items-center justify-between">
                  <StatusPill status={tour.status} />
                  <Text className="font-body text-xs text-muted-foreground">
                    {formatIST(tour.createdAt, 'dd MMM yyyy')}
                  </Text>
                </View>

                <Text className="mb-1 font-body-semibold text-body text-foreground">
                  {tour.propertyTitle}
                </Text>

                <View className="mb-2 flex-row items-center gap-1.5">
                  {tour.mode === 'video' ? (
                    <Video size={13} color={colors.primary} />
                  ) : (
                    <Clock size={13} color={colors.mutedForeground} />
                  )}
                  <Text className="font-body text-xs text-muted-foreground">
                    {tour.modeLabel}
                  </Text>
                </View>

                {tour.scheduledAt ? (
                  <Text className="font-body-medium text-xs text-emerald-700 dark:text-success">
                    Confirmed for: {formatIST(tour.scheduledAt, 'dd MMM yyyy, hh:mm a')}
                  </Text>
                ) : (
                  <Text className="font-body text-xs text-muted-foreground">
                    Proposed slots: {tour.proposedSlots.length}
                  </Text>
                )}

                {tour.status === 'requested' && tour.proposedBy === 'student' && (
                  <View className="mt-3 flex-row gap-2 border-t border-border pt-3">
                    <TouchableOpacity
                      onPress={() => {
                        setConfirmTourTarget(tour);
                        setSelectedSlot(tour.proposedSlots[0] ?? '');
                        setMeetingLink('');
                      }}
                      disabled={tourActionMutation.isPending}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5"
                    >
                      <CheckCircle2 size={15} color={colors.primaryForeground} />
                      <Text className="font-body-semibold text-xs text-primary-foreground">
                        Confirm Slot
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        void handleDeclineTour(tour.id);
                      }}
                      disabled={tourActionMutation.isPending}
                      className="flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/50 px-4 py-2.5"
                    >
                      <XCircle size={15} color={colors.destructive} />
                      <Text className="font-body-semibold text-xs text-destructive">
                        Decline
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Reject Booking Reason Modal */}
      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectTarget(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/55 px-5">
          <View className="w-full max-w-sm rounded-2xl border border-border bg-card p-5">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-heading text-h3 text-foreground">Decline Application</Text>
              <TouchableOpacity onPress={() => setRejectTarget(null)}>
                <X size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text className="mb-3 font-body text-xs text-muted-foreground">
              Select a reason for declining {rejectTarget?.studentName ?? 'this application'}:
            </Text>

            <View className="mb-3 flex-row flex-wrap gap-2">
              {REJECT_REASONS.map((r) => {
                const selected = rejectReason === r.value;
                return (
                  <TouchableOpacity
                    key={r.value}
                    onPress={() => {
                      selectionFeedback();
                      setRejectReason(r.value);
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1.5',
                      selected ? 'border-primary bg-primary' : 'border-border bg-muted/50',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        selected ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              value={rejectNote}
              onChangeText={setRejectNote}
              placeholder="Optional note to student"
              placeholderTextColor={colors.mutedForeground}
              maxLength={500}
              className="mb-4 h-11 rounded-xl border border-border bg-background px-3 font-body text-sm text-foreground"
            />

            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => setRejectTarget(null)}
                className="flex-1 items-center justify-center rounded-xl border border-border py-2.5"
              >
                <Text className="font-body-semibold text-sm text-foreground">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  void handleConfirmReject();
                }}
                disabled={bookingActionMutation.isPending}
                className="flex-1 items-center justify-center rounded-xl bg-destructive py-2.5"
              >
                {bookingActionMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.destructiveForeground} />
                ) : (
                  <Text className="font-body-semibold text-sm text-destructive-foreground">
                    Confirm Decline
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Confirm Tour Slot Modal */}
      <Modal
        visible={Boolean(confirmTourTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setConfirmTourTarget(null)}
      >
        <View className="flex-1 justify-end bg-black/55">
          <Pressable className="flex-1" onPress={() => setConfirmTourTarget(null)} />
          <SafeAreaView
            edges={['bottom']}
            className="rounded-t-3xl border-t border-border bg-card p-5"
          >
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-heading text-h3 text-foreground">Confirm Tour Slot</Text>
              <TouchableOpacity onPress={() => setConfirmTourTarget(null)}>
                <X size={18} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            <Text className="mb-2 font-body-medium text-xs text-muted-foreground">
              Choose one of the proposed times:
            </Text>

            <View className="mb-4 gap-2">
              {(confirmTourTarget?.proposedSlots ?? []).map((slot) => {
                const selected = selectedSlot === slot;
                return (
                  <TouchableOpacity
                    key={slot}
                    onPress={() => {
                      selectionFeedback();
                      setSelectedSlot(slot);
                    }}
                    className={cn(
                      'flex-row items-center justify-between rounded-xl border p-3',
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-background',
                    )}
                  >
                    <Text className="font-body-medium text-xs text-foreground">
                      {formatIST(slot, 'EEEE, dd MMM yyyy, hh:mm a')}
                    </Text>
                    {selected && <CheckCircle2 size={16} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>

            {confirmTourTarget?.mode === 'video' && (
              <View className="mb-4">
                <Text className="mb-1.5 font-body-medium text-xs text-foreground">
                  Video Meeting Link (Meet / Zoom / WhatsApp)
                </Text>
                <TextInput
                  value={meetingLink}
                  onChangeText={setMeetingLink}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  className="h-11 rounded-xl border border-border bg-background px-3 font-body text-sm text-foreground"
                />
              </View>
            )}

            <TouchableOpacity
              onPress={() => {
                void handleConfirmTour();
              }}
              disabled={!selectedSlot || tourActionMutation.isPending}
              className="items-center justify-center rounded-xl bg-primary py-3.5"
            >
              {tourActionMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primaryForeground} />
              ) : (
                <Text className="font-heading-semibold text-sm text-primary-foreground">
                  Confirm Tour
                </Text>
              )}
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
