import React, { useMemo, useCallback, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Search, SlidersHorizontal, MapPin, Wrench, Users } from 'lucide-react-native';
import { FlashList } from '@shopify/flash-list';
import { useTranslation } from 'react-i18next';
import { useFiltersStore } from '@/stores/filters';
import { useDebounce } from '@/hooks/useDebounce';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useThemeColors } from '@/theme/use-theme-colors';
import { PriceTag } from '@/components/common/price-tag';
import { TiltedCard } from '@/components/common/tilted-card';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { RoomCardSkeleton } from '@/components/common/list-skeletons';
import { Chip } from '@/components/ui/chip';
import { getErrorCode } from '@/api/errors';
import { flattenPages } from '@/api/pagination';
import { useCitiesQuery, useInfiniteRoomsQuery } from '../queries';
import {
  buildSearchParams,
  CITY_CENTER_COORDS,
  roomCardDtoToViewModel,
} from '../mappers';
import type { RoomCardViewModel } from '../types';
import { FilterSheet } from '../components/filter-sheet';
import { SHOW_DEV_MENU } from '@/lib/dev';

export function ExploreScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [filterVisible, setFilterVisible] = useState(false);

  const query = useFiltersStore((s) => s.query);
  const city = useFiltersStore((s) => s.city);
  const near = useFiltersStore((s) => s.near);
  const radiusKm = useFiltersStore((s) => s.radiusKm);
  const budgetMin = useFiltersStore((s) => s.budgetMin);
  const budgetMax = useFiltersStore((s) => s.budgetMax);
  const roomTypes = useFiltersStore((s) => s.roomTypes);
  const genderPolicy = useFiltersStore((s) => s.genderPolicy);
  const amenities = useFiltersStore((s) => s.amenities);
  const foodIncluded = useFiltersStore((s) => s.foodIncluded);
  const availableBy = useFiltersStore((s) => s.availableBy);
  const sortBy = useFiltersStore((s) => s.sortBy);
  const setFilter = useFiltersStore((s) => s.setFilter);
  const resetFilters = useFiltersStore((s) => s.resetFilters);

  const debouncedQuery = useDebounce(query, 300);

  // 1. Fetch cities
  const { data: cities = [], isLoading: isLoadingCities } = useCitiesQuery();

  // Active city selection (default to filters.city or first city's slug)
  const selectedCitySlug = useMemo(() => {
    if (city) return city.toLowerCase();
    if (cities.length > 0 && cities[0]) return cities[0].slug;
    return 'indore';
  }, [city, cities]);

  const selectedCityName = useMemo(() => {
    const found = cities.find((c) => c.slug === selectedCitySlug);
    return found ? found.name : 'Indore';
  }, [cities, selectedCitySlug]);

  // Active modal filter count (excluding city bar selection)
  const activeModalFilterCount = useMemo(() => {
    let count = 0;
    if (budgetMin !== null) count++;
    if (budgetMax !== null) count++;
    if (roomTypes.length > 0) count++;
    if (genderPolicy !== null) count++;
    if (amenities.length > 0) count++;
    if (foodIncluded !== null) count++;
    if (availableBy !== null) count++;
    if (sortBy !== 'relevance') count++;
    return count;
  }, [budgetMin, budgetMax, roomTypes, genderPolicy, amenities, foodIncluded, availableBy, sortBy]);

  // 2. Prepare reactive search params
  const searchParams = useMemo(() => {
    const effectiveNear =
      sortBy === 'distance'
        ? near ?? CITY_CENTER_COORDS[selectedCitySlug] ?? CITY_CENTER_COORDS.indore
        : near;

    return buildSearchParams(
      {
        city,
        query: debouncedQuery,
        near: effectiveNear,
        radiusKm,
        budgetMin,
        budgetMax,
        roomTypes,
        genderPolicy,
        amenities,
        foodIncluded,
        availableBy,
        sortBy,
      },
      selectedCitySlug,
      effectiveNear,
    );
  }, [
    city,
    debouncedQuery,
    near,
    radiusKm,
    budgetMin,
    budgetMax,
    roomTypes,
    genderPolicy,
    amenities,
    foodIncluded,
    availableBy,
    sortBy,
    selectedCitySlug,
  ]);

  // 3. Infinite rooms query
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteRoomsQuery(searchParams, { enabled: !isLoadingCities });

  useRefreshOnFocus(refetch);

  const allItems = useMemo(() => {
    const pages = data?.pages;
    const dtos = flattenPages(pages);
    return dtos.map((dto) => roomCardDtoToViewModel(dto, selectedCityName));
  }, [data?.pages, selectedCityName]);

  const totalCount = data?.pages[0]?.total ?? allItems.length;

  const handleCitySelect = useCallback(
    (slug: string) => {
      setFilter('city', slug);
      if (sortBy === 'distance') {
        setFilter('near', CITY_CENTER_COORDS[slug] ?? CITY_CENTER_COORDS.indore!);
      }
    },
    [setFilter, sortBy],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: RoomCardViewModel; index: number }) => (
      <View className="mb-4">
        <TiltedCard
          imageSrc={item.coverImageUrl || undefined}
          captionText={item.ratingDisplay}
          imageHeight={185}
          radius={18}
          rotateAmplitude={14}
          index={index}
          onClick={() => router.push(`/property/${item.id}`)}
        >
          <View className="bg-card p-3.5">
            <View className="mb-1 flex-row items-center justify-between">
              <PriceTag paise={item.rentPaise} size="default" />
              <View className="flex-row items-center gap-1.5">
                {item.distanceKm !== undefined && (
                  <View className="rounded-full bg-muted px-2 py-0.5">
                    <Text className="font-body-medium text-[11px] text-muted-foreground">
                      {item.distanceKm.toFixed(1)} km
                    </Text>
                  </View>
                )}
                <View className="rounded-full bg-primary/10 px-2.5 py-0.5">
                  <Text className="font-body-semibold text-[11px] capitalize text-primary">
                    {item.roomTypeLabel}
                  </Text>
                </View>
              </View>
            </View>

            <Text className="mb-1.5 font-body-semibold text-body text-foreground" numberOfLines={1}>
              {item.title}
            </Text>

            <View className="mb-2 flex-row items-center gap-1">
              <MapPin size={13} color={colors.mutedForeground} />
              <Text className="font-body text-xs text-muted-foreground">
                {item.locality}, {item.cityDisplayName}
              </Text>
            </View>

            <View className="flex-row items-center justify-between border-t border-border/60 pt-2">
              <View className="rounded bg-muted px-2 py-0.5">
                <Text className="font-body text-xs text-muted-foreground">
                  {item.genderPolicyLabel}
                </Text>
              </View>
              <Text className="font-body text-xs text-muted-foreground">0% Brokerage</Text>
            </View>
          </View>
        </TiltedCard>
      </View>
    ),
    [colors.mutedForeground],
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Header with Search and Dev Menu */}
      <View className="border-b border-border bg-card px-4 pb-3 pt-2">
        <View className="mb-3 flex-row items-center justify-between">
          <View>
            <Text className="font-heading text-h2 text-foreground">
              {t('search.title', 'Find Your Nest')}
            </Text>
            <Text className="font-body text-xs text-muted-foreground">
              {t('search.subtitle', 'Direct from verified owners • 0% Brokerage')}
            </Text>
          </View>
          {SHOW_DEV_MENU && (
            <TouchableOpacity
              onPress={() => router.push('/dev')}
              className="flex-row items-center gap-1 rounded-full bg-muted/80 px-2.5 py-1.5"
              accessibilityRole="button"
              accessibilityLabel="Open Dev Menu"
            >
              <Wrench size={13} color={colors.mutedForeground} />
              <Text className="font-body-medium text-xs text-muted-foreground">Dev</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search Bar */}
        <View className="flex-row items-center gap-2 rounded-xl border border-border bg-muted/70 px-3 py-2">
          <Search size={18} color={colors.mutedForeground} />
          <TextInput
            placeholder={t('search.searchPlaceholder', 'Search locality, college, city...')}
            placeholderTextColor={colors.mutedForeground}
            value={query}
            onChangeText={(text) => setFilter('query', text)}
            className="flex-1 p-0 font-body text-sm text-foreground"
            accessibilityLabel="Search input"
          />
          <TouchableOpacity
            testID="explore-filter-button"
            onPress={() => setFilterVisible(true)}
            className="flex-row items-center gap-1 rounded-lg bg-card px-2 py-1.5 border border-border"
            accessibilityRole="button"
            accessibilityLabel={
              activeModalFilterCount > 0
                ? `Filter options (${activeModalFilterCount} active)`
                : 'Filter options'
            }
          >
            <SlidersHorizontal
              size={16}
              color={activeModalFilterCount > 0 ? colors.primary : colors.foreground}
            />
            {activeModalFilterCount > 0 && (
              <View className="h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1">
                <Text className="font-body-semibold text-[10px] text-primary-foreground">
                  {activeModalFilterCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* City Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-3 flex-row gap-2"
        >
          {cities.map((c) => (
            <Chip
              key={c.slug}
              label={c.name}
              selected={selectedCitySlug === c.slug}
              onPress={() => handleCitySelect(c.slug)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Content Area */}
      {isLoading || isLoadingCities ? (
        <View className="gap-4 p-4">
          <RoomCardSkeleton />
          <RoomCardSkeleton />
        </View>
      ) : isError ? (
        <ErrorState code={getErrorCode(error)} onRetry={() => refetch()} className="flex-1" />
      ) : allItems.length === 0 ? (
        <EmptyState
          title={t('search.noResults', 'No rooms found')}
          description={t(
            'search.noResultsDescription',
            'Try broadening your filters or searching a different area.',
          )}
          actionLabel={t('search.clearFilters', 'Clear all filters')}
          onAction={() => resetFilters()}
          icon={Search}
        />
      ) : (
        <FlashList
          data={allItems}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="font-body-semibold text-sm text-foreground">
                {t('search.verifiedRoomsCount', {
                  count: totalCount,
                  city: selectedCityName,
                  defaultValue: `${totalCount} Verified Rooms in ${selectedCityName}`,
                })}
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(student)/(tabs)/roommates')}
                className="flex-row items-center gap-1"
                accessibilityRole="button"
                accessibilityLabel="Find Roommates"
              >
                <Users size={14} color={colors.primary} />
                <Text className="font-body-semibold text-xs text-primary">
                  {t('search.findRoommates', 'Find Roommates')}
                </Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View className="mt-4">
                <RoomCardSkeleton />
              </View>
            ) : null
          }
        />
      )}

      <FilterSheet
        visible={filterVisible}
        citySlug={selectedCitySlug}
        cityName={selectedCityName}
        onClose={() => setFilterVisible(false)}
      />
    </SafeAreaView>
  );
}

export default ExploreScreen;
