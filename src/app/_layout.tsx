import '../global.css';
import '@/i18n';
import '@/lib/nativewind-interop';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  useFonts as useJakartaFonts,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/api/query-client';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from '@/components/ui/toast';
import { OfflineBanner } from '@/components/common/offline-banner';
import { setReducedMotion } from '@/lib/haptics';
import { useReducedMotion } from 'react-native-reanimated';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import * as SystemUI from 'expo-system-ui';
import { NavigationBar } from 'expo-navigation-bar';
import { Platform } from 'react-native';
import { useColorScheme } from 'nativewind';
import { AuthGate } from '@/features/auth/components/auth-gate';
import { useSessionSync } from '@/features/auth/session-sync';
import { colors, darkColors } from '@/theme/tokens';

// Prevent splash screen from auto-hiding until assets are loaded
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootLayoutContent() {
  useSessionSync();

  return (
    <>
      <AuthGate />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        <Stack.Screen name="(student)" options={{ animation: 'fade' }} />
        <Stack.Screen name="(owner)" options={{ animation: 'fade' }} />
        <Stack.Screen
          name="property/[id]"
          options={{ headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="booking/[id]"
          options={{ headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen name="tour/[id]" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen
          name="chat/[threadId]"
          options={{ headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen name="dev" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="+not-found" options={{ title: 'Oops!' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [interLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  const [jakartaLoaded] = useJakartaFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const isReducedMotion = useReducedMotion();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    setReducedMotion(Boolean(isReducedMotion));
  }, [isReducedMotion]);

  // Keep Web `html.dark` class and native SystemUI aligned with active colorScheme so
  // CSS variables (`global.css`) and JS tokens (`useThemeColors()`) never diverge.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
    }
    SystemUI.setBackgroundColorAsync(
      isDark ? darkColors.background : colors.background,
    ).catch(() => {});
  }, [isDark]);

  useEffect(() => {
    if (interLoaded && jakartaLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [interLoaded, jakartaLoaded]);

  if (!interLoaded || !jakartaLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <OfflineBanner />
            <RootLayoutContent />
            <Toaster />
            <StatusBar style={isDark ? 'light' : 'dark'} />
            {Platform.OS === 'android' && <NavigationBar style={isDark ? 'dark' : 'light'} />}
          </QueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
