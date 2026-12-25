import { useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { ImagePlus, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/ui/toast';
import { useThemeColors } from '@/theme/use-theme-colors';
import { pickListingPhotos } from '../pick-photos';
import { PHOTO_MAX, PHOTO_MIN, type ListingPhoto } from '../photos';

interface PhotoPickerProps {
  photos: ListingPhoto[];
  onChange: (photos: ListingPhoto[]) => void;
  disabled?: boolean;
}

/** Grid of the listing's photos with an "Add photos" tile. The first photo is the cover. */
export function PhotoPicker({ photos, onChange, disabled }: PhotoPickerProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [picking, setPicking] = useState(false);

  const addPhotos = async () => {
    setPicking(true);
    try {
      const picked = await pickListingPhotos(PHOTO_MAX - photos.length);
      if (picked.length > 0) onChange([...photos, ...picked]);
    } catch {
      toast.error(t('createListing.pickFailed'));
    } finally {
      setPicking(false);
    }
  };

  return (
    <View>
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="font-body-semibold text-xs text-foreground">
          {t('createListing.photosTitle')}
        </Text>
        <Text className="font-body text-xs text-muted-foreground">
          {t('createListing.photosCount', { count: photos.length, max: PHOTO_MAX })}
        </Text>
      </View>
      <Text className="mb-2 font-body text-xs text-muted-foreground">
        {t('createListing.photosHint', { min: PHOTO_MIN, max: PHOTO_MAX })}
      </Text>

      <View className="flex-row flex-wrap gap-2">
        {photos.map((photo, index) => (
          <View
            key={photo.uri}
            className="h-24 w-24 overflow-hidden rounded-xl border border-border bg-muted"
          >
            <Image
              source={{ uri: photo.uri }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              accessibilityLabel={t('createListing.photo', { number: index + 1 })}
            />
            {index === 0 && (
              <View className="absolute bottom-1 left-1 rounded-md bg-primary px-1.5 py-0.5">
                <Text className="font-body-semibold text-xs text-primary-foreground">
                  {t('createListing.cover')}
                </Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => onChange(photos.filter((_, i) => i !== index))}
              disabled={disabled}
              className="absolute right-0 top-0 h-11 w-11 items-end p-1"
              accessibilityRole="button"
              accessibilityLabel={t('createListing.removePhoto', { number: index + 1 })}
            >
              <View className="h-7 w-7 items-center justify-center rounded-full bg-card">
                <X size={16} color={colors.foreground} />
              </View>
            </TouchableOpacity>
          </View>
        ))}

        {photos.length < PHOTO_MAX && (
          <TouchableOpacity
            onPress={() => {
              void addPhotos();
            }}
            disabled={disabled || picking}
            className="h-24 w-24 items-center justify-center gap-1 rounded-xl border border-dashed border-primary bg-card"
            accessibilityRole="button"
            accessibilityLabel={t('createListing.addPhotos')}
          >
            {picking ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <ImagePlus size={20} color={colors.primary} />
                <Text className="font-body-medium text-xs text-foreground">
                  {t('createListing.addPhotos')}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
