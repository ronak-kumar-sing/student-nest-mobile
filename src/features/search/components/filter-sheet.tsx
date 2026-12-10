import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, RotateCcw, Check } from 'lucide-react-native';
import { useThemeColors } from '@/theme/use-theme-colors';
import { useFiltersStore, type SortOption } from '@/stores/filters';
import { paiseToRupees, rupeesToPaise } from '@/lib/money';
import { selectionFeedback, mediumImpact } from '@/lib/haptics';
import { CITY_CENTER_COORDS, ROOM_TYPE_LABELS } from '../mappers';
import { cn } from '@/lib/cn';

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'distance', label: 'Nearest to Campus' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'newest', label: 'Newest' },
];

const BUDGET_PRESETS: { label: string; minRupees: number | null; maxRupees: number | null }[] = [
  { label: 'Under ₹6k', minRupees: null, maxRupees: 6000 },
  { label: '₹6k – ₹10k', minRupees: 6000, maxRupees: 10000 },
  { label: '₹10k – ₹15k', minRupees: 10000, maxRupees: 15000 },
  { label: '₹15k+', minRupees: 15000, maxRupees: null },
];

const ROOM_TYPE_OPTIONS = Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const GENDER_OPTIONS: { value: string | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'any', label: 'Co-ed' },
  { value: 'male_only', label: 'Boys only' },
  { value: 'female_only', label: 'Girls only' },
];

const FOOD_OPTIONS: { value: boolean | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: true, label: 'Food Included' },
  { value: false, label: 'No Food' },
];

const AMENITY_OPTIONS: { slug: string; label: string }[] = [
  { slug: 'wifi', label: 'WiFi' },
  { slug: 'ac', label: 'AC' },
  { slug: 'attached_bathroom', label: 'Attached Bath' },
  { slug: 'power_backup', label: 'Power Backup' },
  { slug: 'geyser', label: 'Geyser' },
  { slug: 'washing_machine', label: 'Washing Machine' },
  { slug: 'cctv', label: 'CCTV' },
  { slug: 'security_guard', label: 'Security' },
  { slug: 'housekeeping', label: 'Housekeeping' },
  { slug: 'study_table', label: 'Study Table' },
  { slug: 'parking', label: 'Parking' },
  { slug: 'kitchen', label: 'Kitchen' },
];

export interface FilterSheetProps {
  visible: boolean;
  citySlug: string;
  cityName: string;
  onClose: () => void;
}

export function FilterSheet({ visible, citySlug, cityName, onClose }: FilterSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <FilterSheetBody citySlug={citySlug} cityName={cityName} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

function FilterSheetBody({
  citySlug,
  cityName,
  onClose,
}: Omit<FilterSheetProps, 'visible'>) {
  const colors = useThemeColors();
  const {
    budgetMin,
    budgetMax,
    roomTypes,
    genderPolicy,
    amenities,
    foodIncluded,
    sortBy,
    setFilter,
    resetFilters,
  } = useFiltersStore();

  // Initialized fresh each time the sheet opens (avoids setState inside useEffect)
  const [draftMinText, setDraftMinText] = useState(
    budgetMin ? String(Math.round(paiseToRupees(budgetMin))) : '',
  );
  const [draftMaxText, setDraftMaxText] = useState(
    budgetMax ? String(Math.round(paiseToRupees(budgetMax))) : '',
  );
  const [draftRoomTypes, setDraftRoomTypes] = useState<string[]>(() => [...roomTypes]);
  const [draftGender, setDraftGender] = useState<string | null>(genderPolicy);
  const [draftAmenities, setDraftAmenities] = useState<string[]>(() => [...amenities]);
  const [draftFood, setDraftFood] = useState<boolean | null>(foodIncluded);
  const [draftSort, setDraftSort] = useState<SortOption>(sortBy);

  const toggleRoomType = (rt: string) => {
    selectionFeedback();
    setDraftRoomTypes((prev) =>
      prev.includes(rt) ? prev.filter((item) => item !== rt) : [...prev, rt],
    );
  };

  const toggleAmenity = (slug: string) => {
    selectionFeedback();
    setDraftAmenities((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const handleClear = () => {
    selectionFeedback();
    setDraftMinText('');
    setDraftMaxText('');
    setDraftRoomTypes([]);
    setDraftGender(null);
    setDraftAmenities([]);
    setDraftFood(null);
    setDraftSort('relevance');
    resetFilters();
  };

  const handleApply = () => {
    mediumImpact();
    const minVal = parseInt(draftMinText, 10);
    const maxVal = parseInt(draftMaxText, 10);

    let resolvedMin = !isNaN(minVal) && minVal > 0 ? rupeesToPaise(minVal) : null;
    let resolvedMax = !isNaN(maxVal) && maxVal > 0 ? rupeesToPaise(maxVal) : null;

    if (resolvedMin !== null && resolvedMax !== null && resolvedMin > resolvedMax) {
      const swap = resolvedMin;
      resolvedMin = resolvedMax;
      resolvedMax = swap;
    }

    setFilter('budgetMin', resolvedMin);
    setFilter('budgetMax', resolvedMax);
    setFilter('roomTypes', draftRoomTypes);
    setFilter('genderPolicy', draftGender);
    setFilter('amenities', draftAmenities);
    setFilter('foodIncluded', draftFood);
    setFilter('sortBy', draftSort);
    setFilter(
      'near',
      draftSort === 'distance' ? (CITY_CENTER_COORDS[citySlug] ?? CITY_CENTER_COORDS.indore!) : null,
    );
    onClose();
  };

  return (
    <View className="flex-1 justify-end bg-black/55">
      <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close filters" />

      <SafeAreaView
        edges={['bottom']}
        className="max-h-[88%] rounded-t-3xl border-t border-border bg-card"
      >
        {/* Header */}
        <View className="flex-row items-center justify-between border-b border-border px-5 py-4">
          <View>
            <Text className="font-heading text-h3 text-foreground">Filter &amp; Sort</Text>
            <Text className="font-body text-xs text-muted-foreground">
              Showing listings in {cityName}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            className="h-9 w-9 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Close filter modal"
          >
            <X size={18} color={colors.foreground} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, gap: 22 }}
        >
          {/* Sort By */}
          <View>
            <Text className="mb-2.5 font-heading-semibold text-sm text-foreground">Sort By</Text>
            <View className="flex-row flex-wrap gap-2">
              {SORT_OPTIONS.map((opt) => {
                const selected = draftSort === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    testID={`sort-option-${opt.value}`}
                    onPress={() => {
                      selectionFeedback();
                      setDraftSort(opt.value);
                    }}
                    className={cn(
                      'rounded-full border px-3.5 py-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-border bg-muted/60',
                    )}
                    accessibilityRole="button"
                    accessibilityLabel={opt.label}
                    accessibilityState={{ selected }}
                  >
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        selected ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {draftSort === 'distance' && (
              <Text className="mt-2 font-body text-xs text-primary">
                Distances calculated from {cityName} campus &amp; city center.
              </Text>
            )}
          </View>

          {/* Monthly Budget */}
          <View>
            <Text className="mb-2.5 font-heading-semibold text-sm text-foreground">
              Monthly Budget (₹)
            </Text>
            <View className="mb-3 flex-row flex-wrap gap-2">
              {BUDGET_PRESETS.map((preset) => {
                const active =
                  (preset.minRupees === null ? draftMinText === '' : draftMinText === String(preset.minRupees)) &&
                  (preset.maxRupees === null ? draftMaxText === '' : draftMaxText === String(preset.maxRupees));
                return (
                  <TouchableOpacity
                    key={preset.label}
                    onPress={() => {
                      selectionFeedback();
                      setDraftMinText(preset.minRupees ? String(preset.minRupees) : '');
                      setDraftMaxText(preset.maxRupees ? String(preset.maxRupees) : '');
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1.5',
                      active ? 'border-primary bg-primary/15' : 'border-border bg-background',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        active ? 'text-primary' : 'text-foreground',
                      )}
                    >
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="mb-1 font-body text-xs text-muted-foreground">Min ₹</Text>
                <TextInput
                  value={draftMinText}
                  onChangeText={(val) => setDraftMinText(val.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 4000"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  className="h-11 rounded-xl border border-border bg-background px-3 font-body text-sm text-foreground"
                  accessibilityLabel="Minimum monthly rent in rupees"
                />
              </View>
              <Text className="mt-5 font-body text-sm text-muted-foreground">–</Text>
              <View className="flex-1">
                <Text className="mb-1 font-body text-xs text-muted-foreground">Max ₹</Text>
                <TextInput
                  value={draftMaxText}
                  onChangeText={(val) => setDraftMaxText(val.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 15000"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  className="h-11 rounded-xl border border-border bg-background px-3 font-body text-sm text-foreground"
                  accessibilityLabel="Maximum monthly rent in rupees"
                />
              </View>
            </View>
          </View>

          {/* Room Types */}
          <View>
            <Text className="mb-2.5 font-heading-semibold text-sm text-foreground">Room Type</Text>
            <View className="flex-row flex-wrap gap-2">
              {ROOM_TYPE_OPTIONS.map((rt) => {
                const selected = draftRoomTypes.includes(rt.value);
                return (
                  <TouchableOpacity
                    key={rt.value}
                    onPress={() => toggleRoomType(rt.value)}
                    className={cn(
                      'rounded-full border px-3.5 py-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-border bg-muted/60',
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        selected ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {rt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Gender Policy */}
          <View>
            <Text className="mb-2.5 font-heading-semibold text-sm text-foreground">
              Gender Policy
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {GENDER_OPTIONS.map((opt) => {
                const selected = draftGender === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => {
                      selectionFeedback();
                      setDraftGender(opt.value);
                    }}
                    className={cn(
                      'rounded-full border px-3.5 py-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-border bg-muted/60',
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        selected ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Food Included */}
          <View>
            <Text className="mb-2.5 font-heading-semibold text-sm text-foreground">
              Meals &amp; Food
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {FOOD_OPTIONS.map((opt) => {
                const selected = draftFood === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => {
                      selectionFeedback();
                      setDraftFood(opt.value);
                    }}
                    className={cn(
                      'rounded-full border px-3.5 py-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-border bg-muted/60',
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        selected ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Amenities */}
          <View>
            <Text className="mb-2.5 font-heading-semibold text-sm text-foreground">Amenities</Text>
            <View className="flex-row flex-wrap gap-2">
              {AMENITY_OPTIONS.map((item) => {
                const selected = draftAmenities.includes(item.slug);
                return (
                  <TouchableOpacity
                    key={item.slug}
                    onPress={() => toggleAmenity(item.slug)}
                    className={cn(
                      'flex-row items-center gap-1.5 rounded-full border px-3.5 py-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-border bg-muted/60',
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    {selected && <Check size={12} color={colors.primaryForeground} />}
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        selected ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Footer Buttons */}
        <View className="flex-row items-center gap-3 border-t border-border px-5 py-4">
          <TouchableOpacity
            onPress={handleClear}
            className="flex-row items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 py-3"
            accessibilityRole="button"
            accessibilityLabel="Reset filters"
          >
            <RotateCcw size={15} color={colors.foreground} />
            <Text className="font-body-semibold text-sm text-foreground">Reset</Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="apply-filters-button"
            onPress={handleApply}
            className="flex-1 items-center justify-center rounded-xl bg-primary py-3"
            accessibilityRole="button"
            accessibilityLabel="Apply filters"
          >
            <Text className="font-heading-semibold text-sm text-primary-foreground">
              Apply Filters
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}
