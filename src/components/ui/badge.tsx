import React from 'react';
import { Text, View } from 'react-native';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/* ─────────────────────────── variants ─────────────────────────── */

const badgeVariants = cva('items-center justify-center self-start rounded-full px-2.5 py-0.5', {
  variants: {
    variant: {
      default: 'bg-primary',
      secondary: 'bg-secondary',
      destructive: 'bg-destructive',
      outline: 'border border-border bg-transparent',
      success: 'bg-emerald-700 dark:bg-success',
      warning: 'border border-amber-300 bg-amber-100 dark:border-warning/40 dark:bg-warning/20',
      info: 'bg-info',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

const badgeTextVariants = cva('font-body-semibold text-xs', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      secondary: 'text-secondary-foreground',
      destructive: 'text-destructive-foreground',
      outline: 'text-foreground',
      success: 'text-white dark:text-success-foreground',
      warning: 'text-amber-900 dark:text-warning',
      info: 'text-info-foreground',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

/* ─────────────────────────── types ─────────────────────────────── */

type BadgeVariantProps = VariantProps<typeof badgeVariants>;

interface BadgeProps extends BadgeVariantProps {
  children: React.ReactNode;
  className?: string;
  textClassName?: string;
}

/* ─────────────────────────── component ────────────────────────── */

/**
 * Small pill-shaped badge for status labels and counts.
 */
function Badge({ children, variant, className, textClassName }: BadgeProps) {
  return (
    <View className={cn(badgeVariants({ variant }), className)}>
      {typeof children === 'string' ? (
        <Text
          className={cn(badgeTextVariants({ variant }), textClassName)}
          maxFontSizeMultiplier={1.3}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

export { Badge, badgeVariants, badgeTextVariants };
export type { BadgeProps };
