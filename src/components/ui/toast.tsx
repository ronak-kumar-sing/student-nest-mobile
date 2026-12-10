import React from 'react';
import { Platform } from 'react-native';
import { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner-native';

export const Toaster = () => {
  return (
    <SonnerToaster
      position="top-center"
      theme="system"
      richColors
      closeButton
      offset={Platform.OS === 'web' ? 68 : 56}
      autoWiggleOnUpdate="always"
      // Reanimated Web only supports predefined entry/exit builders (not custom worklets),
      // so swap sonner-native's worklet animations on web to eliminate console warnings.
      animation={
        Platform.OS === 'web'
          ? {
              enter: FadeInUp.duration(200),
              exit: FadeOutUp.duration(180),
            }
          : undefined
      }
    />
  );
};

export const toast = {
  success: (message: string, description?: string) => {
    sonnerToast.success(message, { description });
  },
  error: (message: string, description?: string) => {
    sonnerToast.error(message, { description });
  },
  info: (message: string, description?: string) => {
    sonnerToast.info(message, { description });
  },
  warning: (message: string, description?: string) => {
    sonnerToast.warning(message, { description });
  },
  message: (message: string, description?: string) => {
    sonnerToast(message, { description });
  },
};
