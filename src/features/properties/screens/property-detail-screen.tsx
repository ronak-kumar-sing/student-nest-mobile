import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Share,
  Platform,
  Modal,
  TextInput,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Share2,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  MessageSquare,
  Home,
  Calendar,
  Video,
  Footprints,
  Minus,
  Plus,
  X,
  Send,
} from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { Button } from '@/components/ui/button';
import { mapLink } from '@/lib/room-links';
import { RoomCover } from '@/components/common/room-cover';
import { RentActions } from '@/features/inquiries/components/rent-actions';
import { useTranslation } from 'react-i18next';
import { useColorScheme } from 'nativewind';
import { useSessionStore } from '@/stores/session';
import { useThemeColors } from '@/theme/use-theme-colors';
import { formatINR } from '@/lib/money';
import { formatIST } from '@/lib/dates';
import { PriceTag } from '@/components/common/price-tag';
import { PulseHeart } from '@/components/common/pulse-heart';
import { SlideCommit } from '@/components/common/slide-commit';
import { SpotlightCard } from '@/components/common/spotlight-card';
import { ErrorState } from '@/components/common/error-state';
import { EmptyState } from '@/components/common/empty-state';
import { PropertyDetailSkeleton } from '@/components/common/list-skeletons';
import { toast } from '@/components/ui/toast';
import { getErrorCode, getErrorMessage } from '@/api/errors';
import { createIdempotencyKey } from '@/api/http';
import { queryKeyRoots } from '@/api/query-keys';
import { lightImpact, mediumImpact, selectionFeedback } from '@/lib/haptics';
import { cn } from '@/lib/cn';

// Rule: Property screen imports from public indices of sibling features.
import { useToggleFavoriteMutation } from '@/features/favorites';
import { useCreateBookingMutation } from '@/features/bookings';
import { useStartInquiryMutation } from '@/features/inquiries';
import { useCreateTourMutation, generateTourSlotOptions } from '@/features/tours';

import { usePropertyQuery, propertyKeys } from '../queries';
import { propertyPublicDtoToViewModel } from '../mappers';
import type { PropertyPublicDto } from '../types';

const FLOATING_SCRIM_BG = 'rgba(15, 23, 42, 0.72)';

const QUICK_INQUIRY_PROMPTS = [
  'Is this room available for immediate move-in?',
  'Are electricity and WiFi charges included?',
  'Can I schedule a visit this week?',
];

export function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();
  const queryClient = useQueryClient();

  const role = useSessionStore((s) => s.role);
  const isOwner = role === 'owner';

  const { data: rawProperty, isLoading, isError, error, refetch } = usePropertyQuery(id ?? '');

  const property = useMemo(() => {
    return rawProperty ? propertyPublicDtoToViewModel(rawProperty) : null;
  }, [rawProperty]);

  const { toggle: toggleFavorite } = useToggleFavoriteMutation();
  const createBookingMutation = useCreateBookingMutation();
  const startInquiryMutation = useStartInquiryMutation();
  const createTourMutation = useCreateTourMutation();

  // Move-in preset & duration selector state
  const [moveInOffsetDays, setMoveInOffsetDays] = useState<7 | 14 | 30>(7);
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null);

  // Inquiry modal state
  const [inquiryModalVisible, setInquiryModalVisible] = useState(false);
  const [inquiryText, setInquiryText] = useState('');

  // Tour modal state
  const [tourModalVisible, setTourModalVisible] = useState(false);
  const [tourMode, setTourMode] = useState<'in_person' | 'video'>('in_person');
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [tourNote, setTourNote] = useState('');

  const slotOptions = useMemo(() => generateTourSlotOptions(), []);

  const minStayMonths = Math.max(1, property?.minStayMonths ?? 1);
  const durationMonths = useMemo(() => {
    const base = selectedDuration ?? Math.max(minStayMonths, 6);
    return Math.min(24, Math.max(minStayMonths, base));
  }, [selectedDuration, minStayMonths]);

  const durationPresets = useMemo(() => {
    const candidates = [minStayMonths, 6, 11, 12];
    return Array.from(new Set(candidates.filter((m) => m >= minStayMonths && m <= 24)));
  }, [minStayMonths]);

  const selectedMoveInDate = useMemo(() => {
    const now = new Date();
    const presetDate = new Date(now.getTime() + moveInOffsetDays * 24 * 60 * 60 * 1000);
    let chosenDate = presetDate;
    if (property?.availableFrom) {
      const availDate = new Date(property.availableFrom);
      if (!isNaN(availDate.getTime()) && availDate > presetDate) {
        chosenDate = availDate;
      }
    }
    return chosenDate.toISOString().slice(0, 10);
  }, [moveInOffsetDays, property]);

  const handleFavoriteToggle = async (liked: boolean) => {
    if (!id || !property) return;

    const previous = queryClient.getQueryData<PropertyPublicDto>(propertyKeys.detail(id));
    if (previous) {
      queryClient.setQueryData<PropertyPublicDto>(propertyKeys.detail(id), {
        ...previous,
        isFavorite: liked,
      });
    }

    try {
      await toggleFavorite(id, !liked);
    } catch {
      if (previous) {
        queryClient.setQueryData(propertyKeys.detail(id), previous);
      }
    }
  };

  const handleShare = async () => {
    if (!property) return;
    lightImpact();
    const listingUrl =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/property/${property.id}`
        : `https://studentnest.app/property/${property.id}`;
    const shareMessage = `${property.title} • ${formatINR(property.rentPaise)}/mo in ${property.address.locality}, ${property.address.city} (0% Brokerage)`;

    try {
      if (Platform.OS === 'web') {
        const nav = typeof navigator !== 'undefined' ? navigator : undefined;
        if (nav?.share) {
          try {
            await nav.share({
              title: property.title,
              text: shareMessage,
              url: listingUrl,
            });
            return;
          } catch (err: unknown) {
            // Fall through to clipboard unless user intentionally cancelled native share dialog
            if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
              return;
            }
          }
        }
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(`${shareMessage}\n${listingUrl}`);
          toast.success('Listing link copied to clipboard');
          return;
        }
        toast.info('Share link ready: ' + listingUrl);
      } else {
        await Share.share({
          title: property.title,
          message: `${shareMessage}\n${listingUrl}`,
          url: listingUrl,
        });
      }
    } catch {
      toast.error('Could not share listing right now');
    }
  };

  const location = mapLink(rawProperty);
  const handleStartInquiry = async (text = inquiryText.trim()) => {
    if (!property) return false;
    if (!text) {
      toast.error('Please enter a message for the owner');
      return false;
    }

    mediumImpact();
    try {
      const thread = await startInquiryMutation.mutateAsync({
        data: {
          propertyId: property.id,
          text,
        },
        idempotencyKey: createIdempotencyKey(),
      });
      setInquiryModalVisible(false);
      setInquiryText('');
      router.push(`/chat/${thread.id}`);
      return true;
    } catch {
      return false;
      // Error toast is handled in mutation onError
    }
  };

  const toggleSlotSelection = (iso: string) => {
    selectionFeedback();
    setSelectedSlots((prev) => {
      if (prev.includes(iso)) {
        return prev.filter((s) => s !== iso);
      }
      if (prev.length >= 3) {
        toast.info('Select up to 3 preferred time slots');
        return prev;
      }
      return [...prev, iso];
    });
  };

  const handleRequestTour = async () => {
    if (!property) return;
    if (selectedSlots.length === 0) {
      toast.error('Select at least 1 preferred time slot');
      return;
    }

    mediumImpact();
    try {
      const tour = await createTourMutation.mutateAsync({
        data: {
          propertyId: property.id,
          mode: tourMode,
          proposedSlots: selectedSlots,
          note: tourNote.trim() || undefined,
        },
        idempotencyKey: createIdempotencyKey(),
      });
      setTourModalVisible(false);
      setSelectedSlots([]);
      setTourNote('');
      toast.success('Tour request sent to the owner!');
      router.push(`/tour/${tour.id}`);
    } catch {
      // Error toast handled in mutation onError
    }
  };

  const handleApply = async () => {
    if (!property) return;

    const idempotencyKey = createIdempotencyKey();

    try {
      await createBookingMutation.mutateAsync({
        data: {
          propertyId: property.id,
          moveInDate: selectedMoveInDate,
          durationMonths,
          occupants: 1,
        },
        idempotencyKey,
      });

      toast.success(
        t('propertyDetail.applicationSubmitted', 'Booking application submitted successfully!'),
      );
      void queryClient.invalidateQueries({ queryKey: [queryKeyRoots.bookings] });
    } catch (err: unknown) {
      // SlideCommit requires onConfirm to throw so it renders its error state
      toast.error(t(getErrorMessage(getErrorCode(err))));
      throw err;
    }
  };

  if (isLoading) {
    return <PropertyDetailSkeleton />;
  }

  if (isError) {
    const code = getErrorCode(error);
    if (code === 'NOT_FOUND') {
      return (
        <SafeAreaView className="flex-1 bg-background">
          <View className="flex-1 items-center justify-center p-6">
            <EmptyState
              title={t('propertyDetail.notFoundTitle', 'Listing no longer available')}
              description={t(
                'propertyDetail.notFoundDescription',
                'This room may have been unlisted, paused or filled by the owner.',
              )}
              actionLabel={t('propertyDetail.goBack', 'Go Back')}
              onAction={() => router.back()}
              icon={Home}
            />
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView className="flex-1 bg-background">
        <ErrorState code={code} onRetry={() => refetch()} className="flex-1" />
      </SafeAreaView>
    );
  }

  if (!property) return null;

  return (
    <View className="flex-1 bg-background">
      {/* Top Floating Action Bar with guaranteed >=4.5:1 dark translucent scrim */}
      <SafeAreaView
        edges={['top']}
        className="absolute left-0 right-0 top-0 z-20 flex-row items-center justify-between px-4 pt-2"
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ backgroundColor: FLOATING_SCRIM_BG }}
          className="h-10 w-10 items-center justify-center rounded-full"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="flex-row items-center gap-2">
          {!isOwner && (
            <PulseHeart
              liked={property.isFavorite}
              size={40}
              corner={20}
              likedColor="#F87171"
              idleColor="#FFFFFF"
              pillColor={FLOATING_SCRIM_BG}
              onChange={(liked) => handleFavoriteToggle(liked)}
            />
          )}
          <TouchableOpacity
            onPress={() => {
              void handleShare();
            }}
            style={{ backgroundColor: FLOATING_SCRIM_BG }}
            className="h-10 w-10 items-center justify-center rounded-full"
            accessibilityRole="button"
            accessibilityLabel="Share listing"
          >
            <Share2 size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {/* Image Gallery */}
        <View className="h-72 w-full bg-muted">
          <RoomCover url={property.images[0]?.url} type={property.roomType} title={property.title} />
        </View>

        <View className="p-4">
          {/* Price Block */}
          <View className="mb-2 flex-row items-baseline justify-between">
            <PriceTag paise={property.rentPaise} size="lg" />
            <View className="rounded-md bg-primary/10 px-2.5 py-1">
              <Text className="font-body-semibold text-xs capitalize text-primary">
                {property.roomTypeLabel}
              </Text>
            </View>
          </View>

          <Text className="mb-2 font-heading text-h3 text-foreground">{property.title}</Text>

          <View className="mb-4 flex-row items-center gap-1.5">
            <MapPin size={14} color={colors.mutedForeground} />
            <Text className="flex-1 font-body text-sm text-muted-foreground">
              {property.addressRevealed && property.address.line1
                ? `${property.address.line1}, ${property.address.locality}, ${property.address.city}`
                : `${property.address.locality}, ${property.address.city} (${t(
                    'propertyDetail.exactAddressRevealedAfterApproval',
                    'Exact address revealed after approval',
                  )})`}
            </Text>
          </View>

          {location && (
            <Button variant="outline" className="mb-3 min-h-12 rounded-full" onPress={() => {
              void WebBrowser.openBrowserAsync(location.url).catch(() => toast.error(t('listing.mapFailed')));
            }}>
              {t(location.exact ? 'listing.exactMap' : 'listing.areaMap')}
            </Button>
          )}
          {!isOwner && (
            <View className="mb-4">
              <RentActions pending={startInquiryMutation.isPending} onSend={handleStartInquiry} />
            </View>
          )}

          {/* Deposit & Bills breakdown */}
          <View className="shadow-elevation-1 mb-5 flex-row justify-around rounded-xl border border-border bg-card p-3.5">
            <View className="items-center">
              <Text className="font-body text-xs text-muted-foreground">
                {t('propertyDetail.securityDeposit', 'Security Deposit')}
              </Text>
              <Text className="mt-0.5 font-body-semibold text-sm text-foreground">
                {formatINR(property.depositPaise)}
              </Text>
            </View>
            <View className="w-[1px] bg-border" />
            <View className="items-center">
              <Text className="font-body text-xs text-muted-foreground">
                {t('propertyDetail.maintenance', 'Maintenance')}
              </Text>
              <Text className="mt-0.5 font-body-semibold text-sm text-foreground">
                {property.maintenancePaise > 0 ? formatINR(property.maintenancePaise) : 'Included'}
              </Text>
            </View>
            <View className="w-[1px] bg-border" />
            <View className="items-center">
              <Text className="font-body text-xs text-muted-foreground">
                {t('propertyDetail.genderPolicy', 'Gender Policy')}
              </Text>
              <Text className="mt-0.5 font-body-semibold text-sm capitalize text-foreground">
                {property.genderPolicyLabel}
              </Text>
            </View>
          </View>

          {/* Bills Included */}
          <View className="mb-5 rounded-xl border border-border bg-card p-3.5">
            <Text className="mb-1 font-body-semibold text-xs uppercase text-muted-foreground">
              {t('propertyDetail.billsIncluded', 'Bills Included')}
            </Text>
            <Text className="font-body text-sm capitalize text-foreground">
              {property.billsIncluded.length > 0
                ? property.billsIncluded.join(', ')
                : 'None included in rent'}
            </Text>
          </View>

          {/* Owner Trust Badge with SpotlightCard */}
          {property.owner && (
            <View className="mb-5">
              <SpotlightCard
                theme={colorScheme === 'dark' ? 'dark' : 'light'}
                spotlightColor={colors.primary}
                intensity={0.14}
                spotlightSize={240}
                radius={18}
              >
                <View className="flex-row items-center p-4">
                  <View className="mr-3 h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <ShieldCheck size={24} color={colors.primary} />
                  </View>
                  <View className="flex-1">
                    <View className="flex-row items-center">
                      <Text className="mr-1.5 font-body-semibold text-body text-foreground">
                        {property.owner.displayName}
                      </Text>
                      {property.owner.verified && (
                        <View className="rounded bg-emerald-50 px-1.5 py-0.5 dark:bg-success/15">
                          <Text className="font-body-semibold text-[10px] text-emerald-800 dark:text-success">
                            VERIFIED
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text className="font-body text-xs text-muted-foreground">
                      {property.owner.responseRate !== undefined
                        ? t('propertyDetail.responseRate', {
                            rate: Math.round(property.owner.responseRate * 100),
                            defaultValue: `${Math.round(property.owner.responseRate * 100)}% response rate`,
                          })
                        : t('propertyDetail.verifiedOwner', 'Verified Owner')}
                    </Text>
                  </View>

                  {!isOwner && (
                    <TouchableOpacity
                      onPress={() => setInquiryModalVisible(true)}
                      className="h-10 w-10 items-center justify-center rounded-full bg-primary/10"
                      accessibilityRole="button"
                      accessibilityLabel="Ask owner a question"
                    >
                      <MessageSquare size={18} color={colors.primary} />
                    </TouchableOpacity>
                  )}
                </View>
              </SpotlightCard>
            </View>
          )}

          {/* Nearby Colleges & Landmarks */}
          {property.nearby.length > 0 && (
            <View className="mb-5">
              <Text className="mb-2 font-heading text-body text-foreground">
                {t('propertyDetail.nearbyPlaces', 'Nearby Colleges & Landmarks')}
              </Text>
              <View className="gap-2">
                {property.nearby.map((place, idx) => (
                  <View
                    key={idx}
                    className="flex-row items-center justify-between rounded-lg border border-border bg-card p-3"
                  >
                    <View className="flex-row items-center gap-2">
                      <MapPin size={16} color={colors.primary} />
                      <Text className="font-body text-sm text-foreground">{place.name}</Text>
                    </View>
                    <Text className="font-body-medium text-xs text-muted-foreground">
                      {place.distanceKm} km away
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Amenities */}
          {property.amenities.length > 0 && (
            <View className="mb-5">
              <Text className="mb-2 font-heading text-body text-foreground">
                {t('propertyDetail.amenities', 'Amenities')}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {property.amenities.map((item) => (
                  <View
                    key={item.slug}
                    className="flex-row items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
                  >
                    <CheckCircle2 size={14} color={colors.primary} />
                    <Text className="font-body text-xs text-foreground">{item.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Student Actions: Ask Owner, Request Tour, Move-in & Duration, Slide to Apply */}
          {!isOwner && (
            <View className="mt-2 gap-4">
              {/* Quick Actions Row: Ask Owner + Request Tour */}
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => setInquiryModalVisible(true)}
                  className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card py-3"
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Ask Owner"
                >
                  <MessageSquare size={17} color={colors.primary} />
                  <Text className="font-body-semibold text-sm text-foreground">Ask Owner</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    if (selectedSlots.length === 0 && slotOptions[0]) {
                      setSelectedSlots([slotOptions[0].iso]);
                    }
                    setTourModalVisible(true);
                  }}
                  className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 py-3"
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Request Tour"
                >
                  <Calendar size={17} color={colors.primary} />
                  <Text className="font-body-semibold text-sm text-primary">Request Tour</Text>
                </TouchableOpacity>
              </View>

              {/* Move-in Date & Stay Duration Selector */}
              <View className="rounded-2xl border border-border bg-card p-4 gap-3.5">
                <View>
                  <View className="mb-2 flex-row items-center justify-between">
                    <Text className="font-heading-semibold text-sm text-foreground">
                      Preferred Move-in
                    </Text>
                    <Text className="font-body-medium text-xs text-primary">
                      {formatIST(selectedMoveInDate, 'dd MMM yyyy')}
                    </Text>
                  </View>
                  <View className="flex-row gap-2">
                    {[
                      { offset: 7 as const, label: 'Earliest (7d)' },
                      { offset: 14 as const, label: '+14 days' },
                      { offset: 30 as const, label: '+30 days' },
                    ].map((preset) => {
                      const active = moveInOffsetDays === preset.offset;
                      return (
                        <TouchableOpacity
                          key={preset.offset}
                          onPress={() => {
                            selectionFeedback();
                            setMoveInOffsetDays(preset.offset);
                          }}
                          className={cn(
                            'flex-1 items-center rounded-xl border py-2',
                            active ? 'border-primary bg-primary' : 'border-border bg-muted/50',
                          )}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            className={cn(
                              'font-body-medium text-xs',
                              active ? 'text-primary-foreground' : 'text-foreground',
                            )}
                          >
                            {preset.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View className="border-t border-border/60 pt-3">
                  <View className="mb-2 flex-row items-center justify-between">
                    <Text className="font-heading-semibold text-sm text-foreground">
                      Stay Duration
                    </Text>
                    <View className="flex-row items-center gap-2">
                      <TouchableOpacity
                        onPress={() => {
                          selectionFeedback();
                          setSelectedDuration(Math.max(minStayMonths, durationMonths - 1));
                        }}
                        disabled={durationMonths <= minStayMonths}
                        className="h-7 w-7 items-center justify-center rounded-full border border-border bg-muted"
                        accessibilityRole="button"
                        accessibilityLabel="Decrease stay duration"
                      >
                        <Minus size={14} color={colors.foreground} />
                      </TouchableOpacity>
                      <Text className="min-w-[68px] text-center font-heading-semibold text-sm text-foreground">
                        {durationMonths} mo
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          selectionFeedback();
                          setSelectedDuration(Math.min(24, durationMonths + 1));
                        }}
                        disabled={durationMonths >= 24}
                        className="h-7 w-7 items-center justify-center rounded-full border border-border bg-muted"
                        accessibilityRole="button"
                        accessibilityLabel="Increase stay duration"
                      >
                        <Plus size={14} color={colors.foreground} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View className="flex-row flex-wrap gap-2">
                    {durationPresets.map((months) => {
                      const active = durationMonths === months;
                      return (
                        <TouchableOpacity
                          key={months}
                          onPress={() => {
                            selectionFeedback();
                            setSelectedDuration(months);
                          }}
                          className={cn(
                            'rounded-full border px-3 py-1.5',
                            active ? 'border-primary bg-primary/15' : 'border-border bg-muted/40',
                          )}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            className={cn(
                              'font-body-medium text-xs',
                              active ? 'text-primary' : 'text-foreground',
                            )}
                          >
                            {months} months
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              <SlideCommit
                label={t('propertyDetail.slideToApply', 'Slide to apply')}
                doneLabel={t('propertyDetail.applied', 'Applied!')}
                errorLabel={t('propertyDetail.applicationFailed', 'Application failed')}
                onConfirm={handleApply}
                trackColor={colors.card}
                handleColor={colors.primary}
                successColor={colors.success}
                dangerColor={colors.destructive}
              />
            </View>
          )}
        </View>
      </ScrollView>

      {/* Ask Owner / Start Inquiry Modal */}
      <Modal
        visible={inquiryModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInquiryModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/55">
          <Pressable className="flex-1" onPress={() => setInquiryModalVisible(false)} />
          <SafeAreaView
            edges={['bottom']}
            className="rounded-t-3xl border-t border-border bg-card p-5"
          >
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-heading text-h3 text-foreground">Ask Owner</Text>
              <TouchableOpacity
                onPress={() => setInquiryModalVisible(false)}
                className="h-8 w-8 items-center justify-center rounded-full bg-muted"
                accessibilityRole="button"
                accessibilityLabel="Close inquiry dialog"
              >
                <X size={16} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            <Text className="mb-3 font-body text-xs text-muted-foreground">
              Direct chat with {property.owner?.displayName ?? 'Verified Owner'} • Contact details stay masked until tour or booking approval.
            </Text>

            <View className="mb-3 flex-row flex-wrap gap-2">
              {QUICK_INQUIRY_PROMPTS.map((prompt) => (
                <TouchableOpacity
                  key={prompt}
                  onPress={() => setInquiryText(prompt)}
                  className="rounded-full border border-border bg-muted/60 px-3 py-1.5"
                >
                  <Text className="font-body text-xs text-foreground">{prompt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              value={inquiryText}
              onChangeText={setInquiryText}
              placeholder="Write your question about rent, food, or availability..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              maxLength={1000}
              className="mb-4 min-h-[96px] rounded-xl border border-border bg-background p-3 font-body text-sm text-foreground"
              textAlignVertical="top"
            />

            <TouchableOpacity
              onPress={() => {
                void handleStartInquiry();
              }}
              disabled={startInquiryMutation.isPending || !inquiryText.trim()}
              className={cn(
                'flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3.5',
                (!inquiryText.trim() || startInquiryMutation.isPending) && 'opacity-55',
              )}
              accessibilityRole="button"
              accessibilityLabel="Send inquiry message"
            >
              {startInquiryMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primaryForeground} />
              ) : (
                <>
                  <Send size={16} color={colors.primaryForeground} />
                  <Text className="font-heading-semibold text-sm text-primary-foreground">
                    Start Chat
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>

      {/* Request Tour Modal */}
      <Modal
        visible={tourModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTourModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/55">
          <Pressable className="flex-1" onPress={() => setTourModalVisible(false)} />
          <SafeAreaView
            edges={['bottom']}
            className="max-h-[85%] rounded-t-3xl border-t border-border bg-card p-5"
          >
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-heading text-h3 text-foreground">Request a Tour</Text>
              <TouchableOpacity
                onPress={() => setTourModalVisible(false)}
                className="h-8 w-8 items-center justify-center rounded-full bg-muted"
                accessibilityRole="button"
                accessibilityLabel="Close tour request dialog"
              >
                <X size={16} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} className="mb-3">
              {/* Tour Mode */}
              <Text className="mb-2 font-heading-semibold text-xs uppercase text-muted-foreground">
                Tour Mode
              </Text>
              <View className="mb-4 flex-row gap-3">
                <TouchableOpacity
                  onPress={() => {
                    selectionFeedback();
                    setTourMode('in_person');
                  }}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-2 rounded-xl border py-2.5',
                    tourMode === 'in_person'
                      ? 'border-primary bg-primary'
                      : 'border-border bg-muted/50',
                  )}
                >
                  <Footprints
                    size={16}
                    color={tourMode === 'in_person' ? colors.primaryForeground : colors.foreground}
                  />
                  <Text
                    className={cn(
                      'font-body-semibold text-xs',
                      tourMode === 'in_person' ? 'text-primary-foreground' : 'text-foreground',
                    )}
                  >
                    In-person Visit
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    selectionFeedback();
                    setTourMode('video');
                  }}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-2 rounded-xl border py-2.5',
                    tourMode === 'video'
                      ? 'border-primary bg-primary'
                      : 'border-border bg-muted/50',
                  )}
                >
                  <Video
                    size={16}
                    color={tourMode === 'video' ? colors.primaryForeground : colors.foreground}
                  />
                  <Text
                    className={cn(
                      'font-body-semibold text-xs',
                      tourMode === 'video' ? 'text-primary-foreground' : 'text-foreground',
                    )}
                  >
                    Video Tour
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Proposed Time Slots */}
              <Text className="mb-2 font-heading-semibold text-xs uppercase text-muted-foreground">
                Pick 1–3 Preferred Slots (IST)
              </Text>
              <View className="mb-4 flex-row flex-wrap gap-2">
                {slotOptions.map((slot) => {
                  const selected = selectedSlots.includes(slot.iso);
                  return (
                    <TouchableOpacity
                      key={slot.iso}
                      onPress={() => toggleSlotSelection(slot.iso)}
                      className={cn(
                        'rounded-xl border px-3 py-2',
                        selected ? 'border-primary bg-primary/15' : 'border-border bg-background',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-body-medium text-xs',
                          selected ? 'text-primary' : 'text-foreground',
                        )}
                      >
                        {slot.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Optional Note */}
              <Text className="mb-2 font-heading-semibold text-xs uppercase text-muted-foreground">
                Note for Owner (Optional)
              </Text>
              <TextInput
                value={tourNote}
                onChangeText={setTourNote}
                placeholder="e.g. Looking to inspect study space and kitchen access"
                placeholderTextColor={colors.mutedForeground}
                maxLength={300}
                className="h-11 rounded-xl border border-border bg-background px-3 font-body text-sm text-foreground"
              />
            </ScrollView>

            <TouchableOpacity
              onPress={() => {
                void handleRequestTour();
              }}
              disabled={createTourMutation.isPending || selectedSlots.length === 0}
              className={cn(
                'flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3.5',
                (selectedSlots.length === 0 || createTourMutation.isPending) && 'opacity-55',
              )}
              accessibilityRole="button"
              accessibilityLabel="Submit tour request"
            >
              {createTourMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primaryForeground} />
              ) : (
                <>
                  <Calendar size={16} color={colors.primaryForeground} />
                  <Text className="font-heading-semibold text-sm text-primary-foreground">
                    Submit Tour Request ({selectedSlots.length})
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

export default PropertyDetailScreen;
