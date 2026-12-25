import { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useNetInfo } from '@react-native-community/netinfo';
import { useDevSettingsStore } from '@/stores/dev-settings';
import { Button } from '@/components/ui/button';
import { parseRent, rentMessage } from '@/lib/rent-offer';
import { useThemeColors } from '@/theme/use-theme-colors';
import { formatINR } from '@/lib/money';
import type { MessageDto } from '../types';

type Props = {
  latest?: MessageDto;
  uid?: string;
  pending: boolean;
  onSend: (text: string) => Promise<boolean>;
};

export function RentActions({ latest, uid, pending, onSend }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const net = useNetInfo();
  const simulateOffline = useDevSettingsStore((state) => state.isOffline);
  const offline = simulateOffline || net.isConnected === false || net.isInternetReachable === false;
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('');
  const last = latest && parseRent(latest.text);
  const incoming = last?.open && latest?.senderId !== uid;
  const offer = rentMessage(incoming ? 'Counteroffer' : 'Rent offer', amount);
  const send = async (text: string | null) => {
    if (!text || pending || offline) return;
    if (await onSend(text)) {
      setAmount('');
      setEditing(false);
    }
  };
  return (
    <View
      className={
        editing || incoming || offline
          ? 'gap-2 rounded-2xl border border-border bg-card p-3'
          : 'gap-2'
      }
    >
      {offline && (
        <Text className="font-body text-sm text-muted-foreground">{t('offers.unavailable')}</Text>
      )}
      {incoming && last && !editing && (
        <View className="flex-row flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={pending || offline}
            onPress={() => void send(rentMessage('Rent accepted', last.rupees))}
          >
            {t('offers.accept', { price: formatINR(Number(last.rupees) * 100) })}
          </Button>
          <Button
            variant="outline"
            disabled={pending || offline}
            onPress={() => void send(rentMessage('Rent declined', last.rupees))}
          >
            {t('offers.decline')}
          </Button>
        </View>
      )}
      {last?.action === 'Rent accepted' && (
        <Text className="font-body text-xs text-muted-foreground">{t('offers.confirm')}</Text>
      )}
      {editing ? (
        <Animated.View entering={reduced ? undefined : FadeInDown.duration(180)} className="gap-2">
          <Text className="font-body-medium text-sm text-foreground">{t('offers.monthly')}</Text>
          <TextInput
            keyboardType="number-pad"
            accessibilityLabel={t('offers.monthly')}
            value={amount}
            placeholder={t('offers.placeholder')}
            placeholderTextColor={colors.mutedForeground}
            className="min-h-12 rounded-xl border border-border px-3 font-body text-body text-foreground"
            onChangeText={setAmount}
            maxLength={7}
            editable={!pending}
          />
          {amount && !offer ? (
            <Text className="text-sm text-destructive">{t('offers.invalid')}</Text>
          ) : null}
          <View className="flex-row gap-2">
            <Button
              className="flex-1"
              disabled={!offer || offline}
              loading={pending}
              onPress={() => void send(offer)}
            >
              {t('offers.send')}
            </Button>
            <Button variant="ghost" disabled={pending} onPress={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
          </View>
        </Animated.View>
      ) : (
        <Button
          variant="secondary"
          className="min-h-11 rounded-full bg-sun"
          textClassName="text-midnight"
          disabled={pending || offline}
          onPress={() => setEditing(true)}
        >
          {t(incoming ? 'offers.counter' : 'offers.make')}
        </Button>
      )}
    </View>
  );
}
