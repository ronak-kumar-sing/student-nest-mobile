import React, { useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Clock, MapPin, CheckCircle2, Phone, Video, ExternalLink } from 'lucide-react-native';
import { StatusPill } from '@/components/common/status-pill';
import { ErrorState } from '@/components/common/error-state';
import { BookingCardSkeleton } from '@/components/common/list-skeletons';
import { formatIST } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { useThemeColors } from '@/theme/use-theme-colors';
import { getErrorCode } from '@/api/errors';
import { useSessionStore } from '@/stores/session';
import { useTourQuery, useTourActionMutation, tourDtoToViewModel } from '@/features/tours';

export default function TourDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const role = useSessionStore((s) => s.role);
  const mySide = role === 'owner' ? 'owner' : 'student';

  const { data: rawTour, isLoading, isError, error, refetch } = useTourQuery(id ?? '');
  const actionMutation = useTourActionMutation();

  const tour = useMemo(() => (rawTour ? tourDtoToViewModel(rawTour) : null), [rawTour]);

  const handleCancel = async () => {
    if (!tour) return;
    try {
      await actionMutation.mutateAsync({
        id: tour.id,
        action: {
          action: 'cancel',
          reason: mySide === 'owner' ? 'Cancelled by owner' : 'Cancelled by student',
        },
      });
      toast.info('Tour cancelled');
    } catch {
      // Mutation onError handles toast
    }
  };

  const handleConfirmSlot = async (slot: string) => {
    if (!tour) return;
    try {
      await actionMutation.mutateAsync({
        id: tour.id,
        action: {
          action: 'confirm',
          slot,
        },
      });
      toast.success('Tour confirmed!');
    } catch {
      // Mutation onError handles toast
    }
  };

  const handleDecline = async () => {
    if (!tour) return;
    try {
      await actionMutation.mutateAsync({
        id: tour.id,
        action: {
          action: 'decline',
          reason: 'Schedule unavailable',
        },
      });
      toast.info('Tour declined');
    } catch {
      // Mutation onError handles toast
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        <View className="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
          <TouchableOpacity
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={18} color={colors.foreground} />
          </TouchableOpacity>
          <Text className="font-heading text-body text-foreground">Tour Details</Text>
          <View className="w-9" />
        </View>
        <View className="gap-3 p-4">
          <BookingCardSkeleton />
          <BookingCardSkeleton />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !tour) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        <View className="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
          <TouchableOpacity
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={18} color={colors.foreground} />
          </TouchableOpacity>
          <Text className="font-heading text-body text-foreground">Tour Details</Text>
          <View className="w-9" />
        </View>
        <ErrorState code={getErrorCode(error)} onRetry={() => refetch()} className="flex-1" />
      </SafeAreaView>
    );
  }

  const canConfirmIncomingProposal =
    tour.status === 'requested' && tour.proposedBy !== mySide;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full bg-muted"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={18} color={colors.foreground} />
        </TouchableOpacity>
        <Text className="font-heading text-body text-foreground">Tour Details</Text>
        <View className="w-9" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        <View className="mb-4 flex-row items-center justify-between">
          <StatusPill status={tour.status} />
          <Text className="font-body text-xs text-muted-foreground">
            Requested {formatIST(tour.createdAt, 'dd MMM yyyy')}
          </Text>
        </View>

        <View className="shadow-elevation-1 mb-5 rounded-xl border border-border bg-card p-4">
          <Text className="mb-1.5 font-heading text-body text-foreground">
            {tour.propertyTitle}
          </Text>
          <View className="mb-1 flex-row items-center gap-1.5">
            {tour.mode === 'video' ? (
              <Video size={13} color={colors.primary} />
            ) : (
              <MapPin size={13} color={colors.mutedForeground} />
            )}
            <Text className="font-body text-xs text-muted-foreground">
              {tour.modeLabel} • {tour.addressLine}
            </Text>
          </View>
          {tour.note ? (
            <Text className="mt-2 rounded-lg bg-muted/60 p-2.5 font-body text-xs text-foreground">
              &ldquo;{tour.note}&rdquo;
            </Text>
          ) : null}
        </View>

        {tour.status === 'confirmed' && tour.scheduledAt ? (
          <View className="mb-5 rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-success/30 dark:bg-success/10">
            <View className="mb-1.5 flex-row items-center gap-2">
              <CheckCircle2
                size={16}
                color={colors.success === '#059669' ? '#065F46' : colors.success}
              />
              <Text className="font-body-semibold text-sm text-emerald-800 dark:text-success">
                Tour Confirmed!
              </Text>
            </View>
            <Text className="font-body-medium text-xs text-foreground">
              Date & Time: {formatIST(tour.scheduledAt, 'EEEE, dd MMMM yyyy, hh:mm a')}
            </Text>

            {tour.contactPhone ? (
              <View className="mt-2.5 flex-row items-center gap-2">
                <Phone size={13} color={colors.foreground} />
                <Text className="font-body text-xs text-foreground">
                  Contact: {tour.contactPhone}
                </Text>
              </View>
            ) : null}

            {tour.meetingLink ? (
              <TouchableOpacity
                onPress={() => {
                  void Linking.openURL(tour.meetingLink!).catch(() =>
                    toast.info(tour.meetingLink!),
                  );
                }}
                className="mt-3 flex-row items-center gap-1.5 self-start rounded-lg bg-primary px-3 py-2"
              >
                <ExternalLink size={13} color={colors.primaryForeground} />
                <Text className="font-body-semibold text-xs text-primary-foreground">
                  Join Video Tour
                </Text>
              </TouchableOpacity>
            ) : (
              <Text className="mt-2 font-body text-xs text-muted-foreground">
                Please arrive 5 minutes before scheduled time. If you need to reschedule, cancel or message the owner.
              </Text>
            )}
          </View>
        ) : (
          <View className="shadow-elevation-1 mb-5 rounded-xl border border-border bg-card p-4">
            <Text className="mb-2 font-body-semibold text-sm text-foreground">Proposed Slots</Text>
            {tour.proposedSlots.map((slot, index) => (
              <View
                key={index}
                className="flex-row items-center justify-between border-b border-border/40 py-2.5 last:border-b-0"
              >
                <View className="flex-row items-center gap-2">
                  <Clock size={14} color={colors.primary} />
                  <Text className="font-body text-xs text-foreground">
                    {formatIST(slot, 'dd MMM yyyy, hh:mm a')}
                  </Text>
                </View>

                {canConfirmIncomingProposal && tour.mode === 'in_person' && (
                  <TouchableOpacity
                    onPress={() => {
                      void handleConfirmSlot(slot);
                    }}
                    disabled={actionMutation.isPending}
                    className="rounded-lg bg-primary px-3 py-1.5"
                  >
                    <Text className="font-body-semibold text-xs text-primary-foreground">
                      Confirm
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        <View className="gap-3">
          {canConfirmIncomingProposal && (
            <Button
              onPress={() => {
                void handleDecline();
              }}
              variant="outline"
              size="default"
              loading={actionMutation.isPending}
              className="w-full"
            >
              Decline Proposal
            </Button>
          )}

          {tour.canCancel && (
            <Button
              onPress={() => {
                void handleCancel();
              }}
              variant="destructive"
              size="default"
              loading={actionMutation.isPending}
              className="w-full"
            >
              Cancel Tour
            </Button>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
