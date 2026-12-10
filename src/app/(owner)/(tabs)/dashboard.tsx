import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  Eye,
  MessageSquare,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Plus,
  Wrench,
  Clock,
  Building2,
  ClipboardList,
  ChevronRight,
  Heart,
} from 'lucide-react-native';
import { RubberSegment } from '@/components/common/rubber-segment';
import { StatusPill } from '@/components/common/status-pill';
import { ErrorState } from '@/components/common/error-state';
import { BookingCardSkeleton } from '@/components/common/list-skeletons';
import { useThemeColors } from '@/theme/use-theme-colors';
import { formatINR } from '@/lib/money';
import { SHOW_DEV_MENU } from '@/lib/dev';
import { flattenPages } from '@/api/pagination';
import { getErrorCode } from '@/api/errors';
import { selectionFeedback } from '@/lib/haptics';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import {
  useOwnerAnalyticsSummaryQuery,
  getAnalyticsDateRange,
  ownerSummaryDtoToViewModel,
} from '@/features/analytics';
import { useMyListingsQuery, propertyOwnerDtoToViewModel } from '@/features/properties';
import { useInfiniteOwnerBookingsQuery } from '@/features/bookings';
import { cn } from '@/lib/cn';

type WindowDays = 7 | 30 | 90;

export default function OwnerDashboardScreen() {
  const colors = useThemeColors();
  const [windowDays, setWindowDays] = useState<WindowDays>(7);
  const [selectedSeriesIdx, setSelectedSeriesIdx] = useState<number | null>(null);

  const rangeParams = useMemo(() => getAnalyticsDateRange(windowDays), [windowDays]);

  const {
    data: rawSummary,
    isLoading: isSummaryLoading,
    isError: isSummaryError,
    error: summaryError,
    refetch: refetchSummary,
    isRefetching: isSummaryRefetching,
  } = useOwnerAnalyticsSummaryQuery(rangeParams);

  const {
    data: listingsData,
    isLoading: isListingsLoading,
    refetch: refetchListings,
  } = useMyListingsQuery({ limit: 10 });

  const { data: pendingBookingsData, refetch: refetchPending } =
    useInfiniteOwnerBookingsQuery({ status: 'pending', limit: 20 });

  useRefreshOnFocus(() => {
    void refetchSummary();
    void refetchListings();
    void refetchPending();
  });

  const summary = useMemo(
    () => (rawSummary ? ownerSummaryDtoToViewModel(rawSummary) : null),
    [rawSummary],
  );

  const listings = useMemo(
    () => flattenPages(listingsData?.pages).map(propertyOwnerDtoToViewModel),
    [listingsData?.pages],
  );

  const pendingCount = flattenPages(pendingBookingsData?.pages).length;

  const seriesSlice = useMemo(() => {
    const pts = summary?.series ?? [];
    return pts.slice(-7);
  }, [summary?.series]);

  const maxViewsInSeries = useMemo(() => {
    if (seriesSlice.length === 0) return 1;
    return Math.max(1, ...seriesSlice.map((p) => p.views));
  }, [seriesSlice]);

  const activeSeriesIndex =
    selectedSeriesIdx !== null && selectedSeriesIdx < seriesSlice.length
      ? selectedSeriesIdx
      : Math.max(0, seriesSlice.length - 1);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Top Header */}
      <View className="border-b border-border bg-card px-4 py-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-2">
            <Text className="font-heading text-h2 text-foreground">Owner Hub</Text>
            <Text className="font-body text-xs text-muted-foreground">
              Student Nest Analytics &amp; Operations
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            {SHOW_DEV_MENU && (
              <TouchableOpacity
                onPress={() => router.push('/dev')}
                className="flex-row items-center gap-1 rounded-full bg-muted px-2.5 py-1.5"
                accessibilityRole="button"
                accessibilityLabel="Open Dev Menu"
              >
                <Wrench size={12} color={colors.mutedForeground} />
                <Text className="font-body-medium text-xs text-muted-foreground">Dev</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => router.push('/property/new')}
              className="flex-row items-center gap-1 rounded-full bg-primary px-3 py-1.5"
              accessibilityRole="button"
              accessibilityLabel="Add New Listing"
            >
              <Plus size={14} color={colors.primaryForeground} />
              <Text className="font-body-semibold text-xs text-primary-foreground">
                Add Room
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Window Range Switcher */}
        <View className="mt-3">
          <RubberSegment
            items={[
              { value: '7', label: 'Last 7 days' },
              { value: '30', label: '30 days' },
              { value: '90', label: '90 days' },
            ]}
            value={String(windowDays)}
            onChange={(val) => {
              setSelectedSeriesIdx(null);
              setWindowDays(Number(val) as WindowDays);
            }}
            trackColor={colors.muted}
            thumbColor={colors.card}
            textColor={colors.mutedForeground}
            activeTextColor={colors.foreground}
            size="sm"
            radius={12}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={isSummaryRefetching}
            onRefresh={() => {
              void refetchSummary();
              void refetchListings();
              void refetchPending();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Pending Applications Action Banner */}
        <TouchableOpacity
          onPress={() => router.push('/(owner)/(tabs)/requests')}
          activeOpacity={0.85}
          className={cn(
            'flex-row items-center justify-between rounded-2xl border p-4',
            pendingCount > 0
              ? 'border-primary/30 bg-primary/10'
              : 'border-border bg-card',
          )}
          accessibilityRole="button"
          accessibilityLabel="Review pending booking requests"
        >
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary">
              <ClipboardList size={18} color={colors.primaryForeground} />
            </View>
            <View>
              <Text className="font-heading-semibold text-sm text-foreground">
                {pendingCount > 0
                  ? `${pendingCount} Pending Booking ${pendingCount === 1 ? 'Request' : 'Requests'}`
                  : 'All Caught Up on Requests'}
              </Text>
              <Text className="font-body text-xs text-muted-foreground">
                {pendingCount > 0
                  ? 'Tap to approve or decline student applications'
                  : 'View booking applications and tour requests'}
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={colors.primary} />
        </TouchableOpacity>

        {isSummaryLoading ? (
          <View className="gap-3">
            <BookingCardSkeleton />
            <BookingCardSkeleton />
          </View>
        ) : isSummaryError ? (
          <ErrorState
            code={getErrorCode(summaryError)}
            onRetry={() => refetchSummary()}
            className="py-8"
          />
        ) : summary ? (
          <>
            {/* KPI 2x2 Grid */}
            <View className="gap-3">
              <View className="flex-row gap-3">
                <View className="flex-1 rounded-2xl border border-border bg-card p-4">
                  <View className="mb-2 flex-row items-center justify-between">
                    <View className="h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <Eye size={16} color={colors.primary} />
                    </View>
                    {summary.trends.viewsLabel && (
                      <Text className="font-body-semibold text-xs text-emerald-700 dark:text-success">
                        {summary.trends.viewsLabel}
                      </Text>
                    )}
                  </View>
                  <Text className="font-heading text-h2 text-foreground">
                    {summary.totals.views.toLocaleString('en-IN')}
                  </Text>
                  <Text className="font-body text-xs text-muted-foreground">
                    Listing Views
                  </Text>
                </View>

                <View className="flex-1 rounded-2xl border border-border bg-card p-4">
                  <View className="mb-2 flex-row items-center justify-between">
                    <View className="h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <MessageSquare size={16} color={colors.primary} />
                    </View>
                    {summary.trends.inquiriesLabel && (
                      <Text className="font-body-semibold text-xs text-emerald-700 dark:text-success">
                        {summary.trends.inquiriesLabel}
                      </Text>
                    )}
                  </View>
                  <Text className="font-heading text-h2 text-foreground">
                    {summary.totals.inquiries.toLocaleString('en-IN')}
                  </Text>
                  <Text className="font-body text-xs text-muted-foreground">
                    Student Inquiries
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 rounded-2xl border border-border bg-card p-4">
                  <View className="mb-2 flex-row items-center justify-between">
                    <View className="h-8 w-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-warning/20">
                      <Calendar
                        size={16}
                        color={colors.warning === '#D97706' ? '#92400E' : colors.warning}
                      />
                    </View>
                    {summary.trends.toursLabel && (
                      <Text className="font-body-semibold text-xs text-emerald-700 dark:text-success">
                        {summary.trends.toursLabel}
                      </Text>
                    )}
                  </View>
                  <Text className="font-heading text-h2 text-foreground">
                    {summary.totals.tours.toLocaleString('en-IN')}
                  </Text>
                  <Text className="font-body text-xs text-muted-foreground">
                    Tour Requests
                  </Text>
                </View>

                <View className="flex-1 rounded-2xl border border-border bg-card p-4">
                  <View className="mb-2 flex-row items-center justify-between">
                    <View className="h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 dark:bg-success/20">
                      <CheckCircle2
                        size={16}
                        color={colors.success === '#059669' ? '#065F46' : colors.success}
                      />
                    </View>
                    <Text className="font-body-medium text-xs text-muted-foreground">
                      {summary.totals.bookingRequests} req
                    </Text>
                  </View>
                  <Text className="font-heading text-h2 text-foreground">
                    {summary.totals.bookingsApproved.toLocaleString('en-IN')}
                  </Text>
                  <Text className="font-body text-xs text-muted-foreground">
                    Bookings Approved
                  </Text>
                </View>
              </View>
            </View>

            {/* Daily Views & Activity Chart */}
            {seriesSlice.length > 0 && (
              <View className="rounded-2xl border border-border bg-card p-4">
                <View className="mb-4 flex-row items-center justify-between">
                  <View>
                    <Text className="font-heading-semibold text-body text-foreground">
                      Daily Listing Interest
                    </Text>
                    <Text className="font-body text-xs text-muted-foreground">
                      {seriesSlice[activeSeriesIndex]?.shortLabel}:{' '}
                      {seriesSlice[activeSeriesIndex]?.views ?? 0} views •{' '}
                      {seriesSlice[activeSeriesIndex]?.inquiries ?? 0} inquiries
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1 rounded-full bg-muted px-2.5 py-1">
                    <Heart size={11} color={colors.primary} />
                    <Text className="font-body-medium text-xs text-foreground">
                      {summary.totals.favorites} saves
                    </Text>
                  </View>
                </View>

                <View className="h-32 flex-row items-end gap-2 pt-2">
                  {seriesSlice.map((pt, idx) => {
                    const selected = idx === activeSeriesIndex;
                    const heightPct = Math.max(12, Math.round((pt.views / maxViewsInSeries) * 100));
                    return (
                      <TouchableOpacity
                        key={pt.date}
                        onPress={() => {
                          selectionFeedback();
                          setSelectedSeriesIdx(idx);
                        }}
                        className="flex-1 items-center"
                        accessibilityRole="button"
                        accessibilityLabel={`${pt.shortLabel}: ${pt.views} views`}
                      >
                        <View className="h-24 w-full items-center justify-end rounded-lg bg-muted/60 p-1">
                          <View
                            style={{
                              height: `${heightPct}%`,
                              width: '100%',
                              borderRadius: 6,
                              backgroundColor: selected ? colors.primary : `${colors.primary}55`,
                            }}
                          />
                        </View>
                        <Text
                          className={cn(
                            'mt-1.5 text-[10px]',
                            selected
                              ? 'font-body-semibold text-primary'
                              : 'font-body text-muted-foreground',
                          )}
                        >
                          {pt.shortLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Conversion Funnel & Response Performance */}
            <View className="rounded-2xl border border-border bg-card p-4 gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-heading-semibold text-body text-foreground">
                  Conversion &amp; Responsiveness
                </Text>
                <TrendingUp size={16} color={colors.primary} />
              </View>

              <View className="flex-row gap-2">
                <View className="flex-1 rounded-xl bg-muted/60 p-3">
                  <Text className="font-body text-[11px] text-muted-foreground">
                    View → Inquiry
                  </Text>
                  <Text className="mt-0.5 font-heading-semibold text-sm text-foreground">
                    {summary.conversion.viewToInquiryPct}
                  </Text>
                </View>
                <View className="flex-1 rounded-xl bg-muted/60 p-3">
                  <Text className="font-body text-[11px] text-muted-foreground">
                    View → Tour
                  </Text>
                  <Text className="mt-0.5 font-heading-semibold text-sm text-foreground">
                    {summary.conversion.viewToTourPct}
                  </Text>
                </View>
                <View className="flex-1 rounded-xl bg-muted/60 p-3">
                  <Text className="font-body text-[11px] text-muted-foreground">
                    Approval Rate
                  </Text>
                  <Text className="mt-0.5 font-heading-semibold text-sm text-foreground">
                    {summary.conversion.approvalRatePct}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between border-t border-border/60 pt-3">
                <View className="flex-row items-center gap-2">
                  <Clock size={14} color={colors.primary} />
                  <Text className="font-body text-xs text-muted-foreground">
                    Booking Response: <Text className="font-body-semibold text-foreground">{summary.response.bookingRatePct}</Text> ({summary.response.bookingAvgMinsLabel})
                  </Text>
                </View>
                <Text className="font-body text-xs text-muted-foreground">
                  Chat: <Text className="font-body-semibold text-foreground">{summary.response.messageRatePct}</Text>
                </Text>
              </View>
            </View>
          </>
        ) : null}

        {/* Top Properties Performance */}
        <View className="rounded-2xl border border-border bg-card p-4">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Building2 size={16} color={colors.primary} />
              <Text className="font-heading-semibold text-body text-foreground">
                Your Properties
              </Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/(owner)/(tabs)/listings')}>
              <Text className="font-body-semibold text-xs text-primary">See all</Text>
            </TouchableOpacity>
          </View>

          {isListingsLoading ? (
            <BookingCardSkeleton />
          ) : listings.length === 0 ? (
            <View className="items-center py-4">
              <Text className="mb-2 font-body text-sm text-muted-foreground">
                No listings created yet.
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/property/new')}
                className="rounded-xl bg-primary px-4 py-2"
              >
                <Text className="font-body-semibold text-xs text-primary-foreground">
                  Create First Listing
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="gap-3">
              {listings.slice(0, 4).map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => router.push(`/property/${item.id}`)}
                  className="rounded-xl border border-border bg-background p-3"
                  activeOpacity={0.8}
                >
                  <View className="mb-1.5 flex-row items-center justify-between gap-2">
                    <Text
                      className="flex-1 font-body-semibold text-sm text-foreground"
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <StatusPill status={item.status} />
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text className="font-body text-xs text-muted-foreground">
                      {item.locality}, {item.city} • {formatINR(item.rentPaise)}/mo
                    </Text>
                    {item.stats && (
                      <Text className="font-body-medium text-xs text-primary">
                        {item.stats.views} views • {item.stats.inquiries} chats
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
