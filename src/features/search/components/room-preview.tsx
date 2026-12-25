import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Heart, MapPin } from 'lucide-react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '@/theme/use-theme-colors';
import { RoomCover } from '@/components/common/room-cover';
import { PriceTag } from '@/components/common/price-tag';
import { useToggleFavoriteMutation } from '@/features/favorites/queries';
import type { RoomCardViewModel } from '../types';

export function RoomPreview({ room, index }: { room: RoomCardViewModel; index: number }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const favorite = useToggleFavoriteMutation();
  return (
    <Animated.View
      entering={reduced || index > 3 ? undefined : FadeInDown.duration(200).delay(index * 35)}
    >
      <View className="mb-5 overflow-hidden rounded-xl border border-border bg-card">
        <Pressable
          onPress={() => router.push(`/property/${room.id}`)}
          accessibilityRole="button"
          accessibilityLabel={room.title}
          className="active:opacity-80"
        >
          <View className="aspect-[16/9] w-full">
            <RoomCover url={room.coverImageUrl} title={room.title} type={room.roomType} />
            <View className="absolute left-3 top-3 rounded-full bg-sun px-3 py-1.5">
              <Text className="font-body-semibold text-xs text-midnight">{room.roomTypeLabel}</Text>
            </View>
          </View>
          <View className="gap-2 p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <PriceTag paise={room.rentPaise} />
              <Text className="font-body-semibold text-sm text-foreground">
                {room.ratingDisplay}
              </Text>
            </View>
            <Text className="font-heading text-h3 text-foreground" numberOfLines={2}>
              {room.title}
            </Text>
            <View className="flex-row items-center gap-1">
              <MapPin size={15} color={colors.mutedForeground} />
              <Text className="flex-1 font-body text-sm text-muted-foreground">
                {room.locality}, {room.cityDisplayName}
              </Text>
            </View>
            <View className="mt-1 flex-row flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Text className="font-body-medium text-sm text-muted-foreground">
                {room.genderPolicyLabel}
              </Text>
              <Text className="font-body-semibold text-sm text-primary">
                {room.distanceKm !== undefined
                  ? t('listing.distance', { km: room.distanceKm.toFixed(1) })
                  : t('listing.details')}
              </Text>
            </View>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(room.isFavorite ? 'listing.unsave' : 'listing.save', {
            title: room.title,
          })}
          accessibilityState={{ selected: room.isFavorite, disabled: favorite.isLoading }}
          className="absolute right-3 top-3 h-11 w-11 items-center justify-center rounded-full bg-card active:opacity-70"
          disabled={favorite.isLoading}
          onPress={() => void favorite.toggle(room.id, room.isFavorite).catch(() => {})}
        >
          <Heart
            size={21}
            color={room.isFavorite ? colors.destructive : colors.foreground}
            fill={room.isFavorite ? colors.destructive : 'none'}
          />
        </Pressable>
      </View>
    </Animated.View>
  );
}
