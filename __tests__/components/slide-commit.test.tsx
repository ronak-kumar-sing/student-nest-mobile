import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { SlideCommit } from '@/components/common/slide-commit';
import { colors, darkColors } from '@/theme/tokens';

let mockScheme: 'light' | 'dark' = 'light';

jest.mock('nativewind', () => ({ useColorScheme: () => ({ colorScheme: mockScheme }) }));
jest.mock('@/lib/haptics', () => ({ mediumImpact: jest.fn() }));

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useSharedValue: (value: number) => ({ get: () => value, set: jest.fn() }),
  useAnimatedStyle: () => ({}),
  withSpring: (v: number) => v,
  withTiming: (v: number) => v,
  withSequence: (v: number) => v,
  interpolate: () => 1,
  runOnJS: (fn: unknown) => fn,
}));

jest.mock('react-native-gesture-handler', () => {
  const pan = { enabled: () => pan, onUpdate: () => pan, onEnd: () => pan };
  return {
    Gesture: { Pan: () => pan },
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  };
});

/** WCAG 2.1 contrast ratio between two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([
  ['light', colors],
  ['dark', darkColors],
] as const)('SlideCommit in %s mode', (scheme, theme) => {
  it('draws a label that can be read on its track', async () => {
    mockScheme = scheme;
    await render(<SlideCommit label="Slide to apply" />);

    const label = screen.getByText('Slide to apply');
    const color = StyleSheet.flatten(label.props.style).color as string;

    // The track is the card surface. White on white made this label invisible.
    expect(color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(contrast(color, theme.card)).toBeGreaterThanOrEqual(4.5);
  });
});
