import { useState } from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

const artwork = {
  flat: require('@/assets/campus/flat.webp'),
  shared: require('@/assets/campus/shared.webp'),
  room: require('@/assets/campus/room.webp'),
};

export function RoomCover({
  url,
  type,
  title,
  showLabel = true,
}: {
  url?: string;
  type: string;
  title: string;
  /** Turn off for small thumbnails, where the label would cover the picture. */
  showLabel?: boolean;
}) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState('');
  const reduced = useReducedMotion();
  const placeholder =
    !url ||
    failed === url ||
    /\/properties\/seed_(demo_)?prop_\d+\/images\/[123]\.jpg(?:\?|$)/.test(
      url.replace(/%2f/gi, '/'),
    );
  const art = type.endsWith('bhk')
    ? artwork.flat
    : type === 'pg' || type === 'shared_room'
      ? artwork.shared
      : artwork.room;
  return (
    <View className="h-full w-full items-center justify-center bg-muted">
      <Image
        source={placeholder ? art : { uri: url }}
        accessibilityLabel={placeholder ? t('listing.illustration') : title}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={reduced ? 0 : 200}
        recyclingKey={url || type}
        onError={() => setFailed(url || '')}
      />
      {placeholder && showLabel && (
        <Text className="absolute bottom-3 rounded-full bg-card px-3 py-1 font-body-medium text-xs text-muted-foreground">
          {t('listing.illustration')}
        </Text>
      )}
    </View>
  );
}
