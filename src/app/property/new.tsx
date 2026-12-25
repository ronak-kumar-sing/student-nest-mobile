import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  MapPin,
  ShieldAlert,
} from 'lucide-react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { formatINR, rupeesToPaise } from '@/lib/money';
import { toast } from '@/components/ui/toast';
import { lightImpact, mediumImpact } from '@/lib/haptics';
import { useThemeColors } from '@/theme/use-theme-colors';
import { isHttpMode } from '@/api/mode';
import { createIdempotencyKey } from '@/api/http';
import { getErrorTranslation } from '@/api/errors';
import { useMyProfile, userMeToProfileViewModel } from '@/features/users';
import {
  PHOTO_MIN,
  PhotoPicker,
  useSubmitListingMutation,
  type CreatePropertyDto,
  type ListingPhoto,
} from '@/features/properties';
import { cn } from '@/lib/cn';

type ApiRoomType = CreatePropertyDto['roomType'];
type ApiAmenity = NonNullable<CreatePropertyDto['amenities']>[number];
type ApiGenderPolicy = NonNullable<CreatePropertyDto['genderPolicy']>;
type ApiFoodPlan = NonNullable<CreatePropertyDto['foodIncluded']>;

const AMENITY_OPTIONS: { slug: ApiAmenity; label: string }[] = [
  { slug: 'wifi', label: 'WiFi' },
  { slug: 'ac', label: 'AC' },
  { slug: 'attached_bathroom', label: 'Attached Bath' },
  { slug: 'power_backup', label: 'Power Backup' },
  { slug: 'geyser', label: 'Geyser' },
  { slug: 'washing_machine', label: 'Washing Machine' },
  { slug: 'cctv', label: 'CCTV' },
  { slug: 'security_guard', label: 'Security Guard' },
  { slug: 'housekeeping', label: 'Housekeeping' },
  { slug: 'balcony', label: 'Balcony' },
  { slug: 'study_table', label: 'Study Table' },
  { slug: 'fridge', label: 'Fridge' },
  { slug: 'parking', label: 'Parking' },
  { slug: 'kitchen', label: 'Kitchen' },
];

const ROOM_TYPES: { label: string; value: ApiRoomType }[] = [
  { label: '1 RK / Single Room', value: '1rk' },
  { label: 'PG Accommodation', value: 'pg' },
  { label: 'Shared Room', value: 'shared_room' },
  { label: 'Hostel', value: 'hostel' },
  { label: '1 BHK Flat', value: '1bhk' },
  { label: '2 BHK Flat', value: '2bhk' },
  { label: '3 BHK Flat', value: '3bhk' },
];

const FOOD_OPTIONS: { label: string; value: ApiFoodPlan }[] = [
  { label: 'No Food', value: 'none' },
  { label: 'Breakfast', value: 'breakfast' },
  { label: '2 Meals', value: 'two_meals' },
  { label: '3 Meals', value: 'three_meals' },
];

interface CityConfig {
  city: string;
  state: string;
  pincode: string;
  geo: { lat: number; lng: number };
  localities: string[];
}

const SEEDED_CITIES: CityConfig[] = [
  {
    city: 'Indore',
    state: 'Madhya Pradesh',
    pincode: '452010',
    geo: { lat: 22.7532, lng: 75.8937 },
    localities: ['Vijay Nagar', 'Palasia', 'Bhawarkua', 'AB Road', 'Geeta Bhawan'],
  },
  {
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    pincode: '462011',
    geo: { lat: 23.2599, lng: 77.4126 },
    localities: ['MP Nagar', 'Arera Colony', 'Kolar Road', 'Habibganj'],
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411038',
    geo: { lat: 18.5204, lng: 73.8567 },
    localities: ['Kothrud', 'Hinjewadi', 'Viman Nagar', 'Baner', 'Aundh'],
  },
];

export default function NewPropertyScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const { data: profileDto } = useMyProfile();
  const profileVm = useMemo(
    () => (profileDto ? userMeToProfileViewModel(profileDto) : null),
    [profileDto],
  );
  const kycNotApproved =
    isHttpMode('properties') && profileVm !== null && profileVm.kycStatus !== 'approved';

  const submitListingMutation = useSubmitListingMutation();
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
  // Set once the draft exists, so that trying again updates it instead of adding another.
  const draftId = useRef<string | undefined>(undefined);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [roomType, setRoomType] = useState<ApiRoomType>('pg');
  const [capacityText, setCapacityText] = useState('4');
  const [selectedCityIdx, setSelectedCityIdx] = useState(0);
  const activeCity = SEEDED_CITIES[selectedCityIdx] ?? SEEDED_CITIES[0]!;
  const [locality, setLocality] = useState(activeCity.localities[0]!);
  const [line1, setLine1] = useState('');
  const [pincode, setPincode] = useState(activeCity.pincode);

  const [rentRupees, setRentRupees] = useState('8500');
  const [depositRupees, setDepositRupees] = useState('17000');
  const [maintenanceRupees, setMaintenanceRupees] = useState('500');
  const [genderPolicy, setGenderPolicy] = useState<ApiGenderPolicy>('any');
  const [foodIncluded, setFoodIncluded] = useState<ApiFoodPlan>('none');
  const [selectedAmenities, setSelectedAmenities] = useState<ApiAmenity[]>([
    'wifi',
    'ac',
    'power_backup',
  ]);

  const isPerBed = roomType === 'pg' || roomType === 'hostel' || roomType === 'shared_room';

  const toggleAmenity = (slug: ApiAmenity) => {
    lightImpact();
    setSelectedAmenities((prev) =>
      prev.includes(slug) ? prev.filter((a) => a !== slug) : [...prev, slug],
    );
  };

  const handleNext = () => {
    mediumImpact();
    if (step === 1) {
      if (title.trim().length < 10) {
        toast.error('Listing title must be at least 10 characters');
        return;
      }
      if (description.trim().length < 50) {
        toast.error('Description must be at least 50 characters');
        return;
      }
      if (!line1.trim()) {
        toast.error('Please enter the street address (hidden until booking approval)');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const rent = parseInt(rentRupees, 10);
      if (isNaN(rent) || rent < 500) {
        toast.error('Monthly rent must be at least ₹500');
        return;
      }
      setStep(3);
    }
  };

  const handlePublish = async () => {
    mediumImpact();
    const rent = parseInt(rentRupees, 10) || 8500;
    const deposit = parseInt(depositRupees, 10) || rent * 2;
    const maintenance = parseInt(maintenanceRupees, 10) || 0;
    const parsedCap = Math.max(1, Math.min(200, parseInt(capacityText, 10) || 1));

    const payload: CreatePropertyDto = {
      title: title.trim(),
      description: description.trim(),
      roomType,
      tenancyType: isPerBed ? 'per_bed' : 'whole_unit',
      capacity: isPerBed ? parsedCap : 1,
      genderPolicy,
      rentPaise: rupeesToPaise(rent),
      depositPaise: rupeesToPaise(deposit),
      maintenancePaise: rupeesToPaise(maintenance),
      foodIncluded,
      minStayMonths: 1,
      noticePeriodDays: 30,
      showWhenFull: false,
      availableFrom: new Date().toISOString().slice(0, 10),
      address: {
        line1: line1.trim(),
        locality,
        city: activeCity.city,
        state: activeCity.state,
        pincode: pincode.trim() || activeCity.pincode,
      },
      geo: activeCity.geo,
      amenities: selectedAmenities,
    };

    try {
      await submitListingMutation.mutateAsync({
        data: payload,
        photos,
        draftId: draftId.current,
        idempotencyKey: createIdempotencyKey(),
        onDraft: (id) => {
          draftId.current = id;
        },
      });
      toast.success(t('createListing.submitted'));
      router.replace('/(owner)/(tabs)/listings');
    } catch (err: unknown) {
      const { key, values } = getErrorTranslation(err);
      const reason = t(key, values);
      toast.error(draftId.current ? t('createListing.draftKept', { reason }) : reason);
    }
  };

  const isSubmitting = submitListingMutation.isPending;
  const needsPhotos = photos.length < PHOTO_MIN;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Top Header */}
      <View className="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
        <TouchableOpacity
          onPress={() => (step > 1 ? setStep((prev) => (prev - 1) as 1 | 2 | 3) : router.back())}
          className="h-9 w-9 items-center justify-center rounded-full bg-muted"
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={18} color={colors.foreground} />
        </TouchableOpacity>
        <View className="items-center">
          <Text className="font-heading text-body text-foreground">Add New Listing</Text>
          <Text className="font-body text-[11px] text-muted-foreground">Step {step} of 3</Text>
        </View>
        <View className="w-9" />
      </View>

      {/* Step Progress Bar */}
      <View className="h-1 w-full bg-muted">
        <View
          style={{ width: `${(step / 3) * 100}%`, backgroundColor: colors.primary }}
          className="h-full"
        />
      </View>

      {kycNotApproved && (
        <View className="mx-4 mt-3 flex-row items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-warning/40 dark:bg-warning/15">
          <ShieldAlert
            size={16}
            color={colors.warning === '#D97706' ? '#92400E' : colors.warning}
          />
          <Text className="flex-1 font-body text-xs text-amber-900 dark:text-warning">
            Your owner KYC status is currently &ldquo;{profileVm?.kycStatus}&rdquo;. Approved owner KYC is required to publish listings on the backend.
          </Text>
        </View>
      )}

      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 18, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={Platform.OS === 'ios' ? 70 : 40}
      >
        {/* STEP 1: Basic Information */}
        {step === 1 && (
          <View className="gap-4">
            <View>
              <Text className="font-heading text-h3 text-foreground">Property Overview</Text>
              <Text className="mt-1 font-body text-xs text-muted-foreground">
                Enter the listing title, description, room type, and seeded city location.
              </Text>
            </View>

            {/* Title */}
            <View>
              <Text className="mb-1.5 font-body-semibold text-xs text-foreground">
                Listing Title (min 10 chars)
              </Text>
              <TextInput
                className="h-12 rounded-xl border border-border bg-card px-3.5 font-body text-sm text-foreground"
                placeholder="e.g. Sunny single room near IIPS, Vijay Nagar"
                placeholderTextColor={colors.mutedForeground}
                value={title}
                onChangeText={setTitle}
                maxLength={100}
              />
            </View>

            {/* Description */}
            <View>
              <View className="mb-1.5 flex-row items-center justify-between">
                <Text className="font-body-semibold text-xs text-foreground">
                  Description (min 50 chars)
                </Text>
                <Text className="font-body text-[11px] text-muted-foreground">
                  {description.trim().length}/50+
                </Text>
              </View>
              <TextInput
                className="min-h-[92px] rounded-xl border border-border bg-card p-3.5 font-body text-sm text-foreground"
                placeholder="Describe furnishings, distance to campus, house environment, and included facilities..."
                placeholderTextColor={colors.mutedForeground}
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={3000}
                textAlignVertical="top"
              />
            </View>

            {/* Room Type Pills */}
            <View>
              <Text className="mb-2 font-body-semibold text-xs text-foreground">Room Category</Text>
              <View className="flex-row flex-wrap gap-2">
                {ROOM_TYPES.map((rt) => {
                  const selected = roomType === rt.value;
                  return (
                    <TouchableOpacity
                      key={rt.value}
                      onPress={() => {
                        lightImpact();
                        setRoomType(rt.value);
                      }}
                      className={cn(
                        'rounded-xl border px-3.5 py-2',
                        selected ? 'border-primary bg-primary' : 'border-border bg-card',
                      )}
                      activeOpacity={0.8}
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

            {isPerBed && (
              <View>
                <Text className="mb-1.5 font-body-semibold text-xs text-foreground">
                  Total Beds / Capacity
                </Text>
                <TextInput
                  className="h-12 rounded-xl border border-border bg-card px-3.5 font-body text-sm text-foreground"
                  keyboardType="numeric"
                  value={capacityText}
                  onChangeText={(v) => setCapacityText(v.replace(/[^0-9]/g, ''))}
                  placeholder="4"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
            )}

            {/* City Selection */}
            <View>
              <Text className="mb-2 font-body-semibold text-xs text-foreground">City</Text>
              <View className="flex-row flex-wrap gap-2">
                {SEEDED_CITIES.map((c, idx) => {
                  const selected = idx === selectedCityIdx;
                  return (
                    <TouchableOpacity
                      key={c.city}
                      onPress={() => {
                        lightImpact();
                        setSelectedCityIdx(idx);
                        setLocality(c.localities[0]!);
                        setPincode(c.pincode);
                      }}
                      className={cn(
                        'rounded-xl border px-4 py-2',
                        selected ? 'border-primary bg-primary' : 'border-border bg-card',
                      )}
                      activeOpacity={0.8}
                    >
                      <Text
                        className={cn(
                          'font-body-medium text-xs',
                          selected ? 'text-primary-foreground' : 'text-foreground',
                        )}
                      >
                        {c.city}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Locality Selection */}
            <View>
              <Text className="mb-2 font-body-semibold text-xs text-foreground">
                Locality / Neighborhood
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {activeCity.localities.map((loc) => {
                    const selected = locality === loc;
                    return (
                      <TouchableOpacity
                        key={loc}
                        onPress={() => {
                          lightImpact();
                          setLocality(loc);
                        }}
                        className={cn(
                          'flex-row items-center gap-1 rounded-xl border px-3 py-2',
                          selected ? 'border-primary bg-primary' : 'border-border bg-card',
                        )}
                        activeOpacity={0.8}
                      >
                        <MapPin
                          size={12}
                          color={selected ? colors.primaryForeground : colors.mutedForeground}
                        />
                        <Text
                          className={cn(
                            'font-body-medium text-xs',
                            selected ? 'text-primary-foreground' : 'text-foreground',
                          )}
                        >
                          {loc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {/* Street Address */}
            <View>
              <Text className="mb-1.5 font-body-semibold text-xs text-foreground">
                Exact Address Line 1 (Hidden until booking/tour confirmation)
              </Text>
              <TextInput
                className="h-12 rounded-xl border border-border bg-card px-3.5 font-body text-sm text-foreground"
                placeholder="e.g. 12, Shanti Nagar, Near College Gate 2"
                placeholderTextColor={colors.mutedForeground}
                value={line1}
                onChangeText={setLine1}
              />
            </View>
          </View>
        )}

        {/* STEP 2: Pricing & Policies */}
        {step === 2 && (
          <View className="gap-4">
            <View>
              <Text className="font-heading text-h3 text-foreground">Rent &amp; Terms</Text>
              <Text className="mt-1 font-body text-xs text-muted-foreground">
                Transparent pricing with 0% brokerage for verified college students.
              </Text>
            </View>

            {/* Monthly Rent Input */}
            <View>
              <Text className="mb-1.5 font-body-semibold text-xs text-foreground">
                Monthly Rent (₹)
              </Text>
              <View className="flex-row items-center rounded-xl border border-border bg-card px-3.5 py-2">
                <Text className="mr-1.5 font-heading text-body text-foreground">₹</Text>
                <TextInput
                  className="flex-1 font-heading text-body text-foreground"
                  keyboardType="numeric"
                  value={rentRupees}
                  onChangeText={(v) => setRentRupees(v.replace(/[^0-9]/g, ''))}
                  placeholder="8500"
                  placeholderTextColor={colors.mutedForeground}
                />
                <Text className="font-body text-xs text-muted-foreground">/ month</Text>
              </View>
            </View>

            {/* Security Deposit Input */}
            <View>
              <Text className="mb-1.5 font-body-semibold text-xs text-foreground">
                Security Deposit (₹)
              </Text>
              <View className="flex-row items-center rounded-xl border border-border bg-card px-3.5 py-2">
                <Text className="mr-1.5 font-heading text-body text-foreground">₹</Text>
                <TextInput
                  className="flex-1 font-heading text-body text-foreground"
                  keyboardType="numeric"
                  value={depositRupees}
                  onChangeText={(v) => setDepositRupees(v.replace(/[^0-9]/g, ''))}
                  placeholder="17000"
                  placeholderTextColor={colors.mutedForeground}
                />
                <Text className="font-body text-xs text-muted-foreground">refundable</Text>
              </View>
            </View>

            {/* Monthly Maintenance */}
            <View>
              <Text className="mb-1.5 font-body-semibold text-xs text-foreground">
                Monthly Maintenance (₹)
              </Text>
              <View className="flex-row items-center rounded-xl border border-border bg-card px-3.5 py-2">
                <Text className="mr-1.5 font-heading text-body text-foreground">₹</Text>
                <TextInput
                  className="flex-1 font-heading text-body text-foreground"
                  keyboardType="numeric"
                  value={maintenanceRupees}
                  onChangeText={(v) => setMaintenanceRupees(v.replace(/[^0-9]/g, ''))}
                  placeholder="500"
                  placeholderTextColor={colors.mutedForeground}
                />
                <Text className="font-body text-xs text-muted-foreground">/ month</Text>
              </View>
            </View>

            {/* Gender Policy */}
            <View>
              <Text className="mb-2 font-body-semibold text-xs text-foreground">Gender Policy</Text>
              <View className="flex-row flex-wrap gap-2">
                {(
                  [
                    { value: 'any', label: 'All / Co-ed' },
                    { value: 'male_only', label: 'Boys Only' },
                    { value: 'female_only', label: 'Girls Only' },
                  ] as const
                ).map((gp) => {
                  const selected = genderPolicy === gp.value;
                  return (
                    <TouchableOpacity
                      key={gp.value}
                      onPress={() => {
                        lightImpact();
                        setGenderPolicy(gp.value);
                      }}
                      className={cn(
                        'rounded-xl border px-4 py-2',
                        selected ? 'border-primary bg-primary' : 'border-border bg-card',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-body-medium text-xs',
                          selected ? 'text-primary-foreground' : 'text-foreground',
                        )}
                      >
                        {gp.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Food Included */}
            <View>
              <Text className="mb-2 font-body-semibold text-xs text-foreground">Food Plan</Text>
              <View className="flex-row flex-wrap gap-2">
                {FOOD_OPTIONS.map((f) => {
                  const selected = foodIncluded === f.value;
                  return (
                    <TouchableOpacity
                      key={f.value}
                      onPress={() => {
                        lightImpact();
                        setFoodIncluded(f.value);
                      }}
                      className={cn(
                        'rounded-xl border px-4 py-2',
                        selected ? 'border-primary bg-primary' : 'border-border bg-card',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-body-medium text-xs',
                          selected ? 'text-primary-foreground' : 'text-foreground',
                        )}
                      >
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* STEP 3: Amenities & Review */}
        {step === 3 && (
          <View className="gap-4">
            <View>
              <Text className="font-heading text-h3 text-foreground">
                {t('createListing.stepThreeTitle')}
              </Text>
              <Text className="mt-1 font-body text-xs text-muted-foreground">
                {t('createListing.stepThreeHint')}
              </Text>
            </View>

            <PhotoPicker photos={photos} onChange={setPhotos} disabled={isSubmitting} />

            <View className="flex-row flex-wrap gap-2">
              {AMENITY_OPTIONS.map((amenity) => {
                const isSelected = selectedAmenities.includes(amenity.slug);
                return (
                  <TouchableOpacity
                    key={amenity.slug}
                    onPress={() => toggleAmenity(amenity.slug)}
                    className={cn(
                      'w-[48%] flex-row items-center gap-2 rounded-xl border px-3 py-2.5',
                      isSelected
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-card',
                    )}
                    activeOpacity={0.8}
                  >
                    <CheckCircle2
                      size={16}
                      color={isSelected ? colors.primary : colors.mutedForeground}
                    />
                    <Text
                      className={cn(
                        'font-body-medium text-xs',
                        isSelected ? 'text-primary' : 'text-foreground',
                      )}
                    >
                      {amenity.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Summary Review Card */}
            <View className="rounded-2xl border border-border bg-card p-4">
              <View className="mb-2 flex-row items-center gap-1.5">
                <Sparkles size={15} color={colors.success} />
                <Text className="font-heading-semibold text-xs uppercase text-emerald-700 dark:text-success">
                  Listing Summary
                </Text>
              </View>

              <Text className="font-heading-semibold text-body text-foreground" numberOfLines={1}>
                {title || 'New Student Nest Room'}
              </Text>
              <Text className="mt-0.5 mb-3 font-body text-xs text-muted-foreground">
                {locality}, {activeCity.city} • {roomType.toUpperCase()}
              </Text>

              <View className="flex-row justify-between border-t border-border pt-3">
                <View>
                  <Text className="font-body text-[11px] text-muted-foreground">Monthly Rent</Text>
                  <Text className="font-heading-semibold text-sm text-foreground">
                    {formatINR(rupeesToPaise(parseInt(rentRupees, 10) || 0))}
                  </Text>
                </View>
                <View>
                  <Text className="font-body text-[11px] text-muted-foreground">Deposit</Text>
                  <Text className="font-heading-semibold text-sm text-foreground">
                    {formatINR(rupeesToPaise(parseInt(depositRupees, 10) || 0))}
                  </Text>
                </View>
                <View>
                  <Text className="font-body text-[11px] text-muted-foreground">Amenities</Text>
                  <Text className="font-heading-semibold text-sm text-foreground">
                    {selectedAmenities.length} selected
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </KeyboardAwareScrollView>

      {/* Sticky Bottom Actions */}
      <View className="border-t border-border bg-card p-4">
        {step < 3 ? (
          <TouchableOpacity
            onPress={handleNext}
            className="h-12 items-center justify-center rounded-xl bg-primary"
            activeOpacity={0.85}
          >
            <Text className="font-heading-semibold text-sm text-primary-foreground">
              Continue
            </Text>
          </TouchableOpacity>
        ) : (
          <>
            {needsPhotos && (
              <Text className="mb-2 text-center font-body text-xs text-muted-foreground">
                {t('createListing.needMore', { min: PHOTO_MIN })}
              </Text>
            )}
            <TouchableOpacity
              onPress={() => {
                void handlePublish();
              }}
              disabled={isSubmitting || needsPhotos}
              accessibilityRole="button"
              accessibilityState={{ disabled: isSubmitting || needsPhotos }}
              className={cn(
                'h-12 flex-row items-center justify-center rounded-xl bg-primary',
                (isSubmitting || needsPhotos) && 'opacity-60',
              )}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={colors.primaryForeground} />
              ) : (
                <Text className="font-heading-semibold text-sm text-primary-foreground">
                  {t('createListing.submit')}
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
