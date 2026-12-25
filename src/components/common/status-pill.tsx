import React from 'react';
import { View, Text } from 'react-native';
import {
  Clock,
  CheckCircle2,
  XCircle,
  FileEdit,
  Send,
  HelpCircle,
  LucideIcon,
} from 'lucide-react-native';
import { cn } from '@/lib/cn';
import { useThemeColors, type ThemeColors } from '@/theme/use-theme-colors';

interface StatusConfig {
  label: string;
  badgeClass: string;
  textClass: string;
  icon: LucideIcon;
  getColor: (colors: ThemeColors) => string;
}

const STATUS_CONFIGS: Record<string, StatusConfig> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 border-amber-300 dark:bg-warning/15 dark:border-warning/40',
    textClass: 'text-amber-900 dark:text-warning',
    icon: Clock,
    getColor: (c) => (c.warning === '#D97706' ? '#92400E' : c.warning),
  },
  requested: {
    label: 'Requested',
    badgeClass: 'bg-amber-50 border-amber-300 dark:bg-warning/15 dark:border-warning/40',
    textClass: 'text-amber-900 dark:text-warning',
    icon: Clock,
    getColor: (c) => (c.warning === '#D97706' ? '#92400E' : c.warning),
  },
  pending_review: {
    label: 'Under Review',
    badgeClass: 'bg-amber-50 border-amber-300 dark:bg-warning/15 dark:border-warning/40',
    textClass: 'text-amber-900 dark:text-warning',
    icon: Clock,
    getColor: (c) => (c.warning === '#D97706' ? '#92400E' : c.warning),
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 border-emerald-300 dark:bg-success/15 dark:border-success/40',
    textClass: 'text-emerald-800 dark:text-success',
    icon: CheckCircle2,
    getColor: (c) => (c.success === '#059669' ? '#065F46' : c.success),
  },
  published: {
    label: 'Published',
    badgeClass: 'bg-emerald-50 border-emerald-300 dark:bg-success/15 dark:border-success/40',
    textClass: 'text-emerald-800 dark:text-success',
    icon: CheckCircle2,
    getColor: (c) => (c.success === '#059669' ? '#065F46' : c.success),
  },
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'bg-emerald-50 border-emerald-300 dark:bg-success/15 dark:border-success/40',
    textClass: 'text-emerald-800 dark:text-success',
    icon: CheckCircle2,
    getColor: (c) => (c.success === '#059669' ? '#065F46' : c.success),
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-destructive/15 border-destructive/30',
    textClass: 'text-destructive',
    icon: XCircle,
    getColor: (c) => c.destructive,
  },
  declined: {
    label: 'Declined',
    badgeClass: 'bg-destructive/15 border-destructive/30',
    textClass: 'text-destructive',
    icon: XCircle,
    getColor: (c) => c.destructive,
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-destructive/15 border-destructive/30',
    textClass: 'text-destructive',
    icon: XCircle,
    getColor: (c) => c.destructive,
  },
  no_show: {
    label: 'No Show',
    badgeClass: 'bg-destructive/15 border-destructive/30',
    textClass: 'text-destructive',
    icon: XCircle,
    getColor: (c) => c.destructive,
  },
  draft: {
    label: 'Draft',
    badgeClass: 'bg-muted border-border',
    textClass: 'text-muted-foreground',
    icon: FileEdit,
    getColor: (c) => c.mutedForeground,
  },
  submitted: {
    label: 'Submitted',
    badgeClass: 'bg-primary/10 border-primary/30',
    textClass: 'text-primary',
    icon: Send,
    getColor: (c) => c.primary,
  },
  paused: {
    label: 'Paused',
    badgeClass: 'bg-muted border-border',
    textClass: 'text-muted-foreground',
    icon: Clock,
    getColor: (c) => c.mutedForeground,
  },
  suspended: {
    label: 'Suspended',
    badgeClass: 'bg-destructive/15 border-destructive/30',
    textClass: 'text-destructive',
    icon: XCircle,
    getColor: (c) => c.destructive,
  },
  deleted: {
    label: 'Deleted',
    badgeClass: 'bg-destructive/15 border-destructive/30',
    textClass: 'text-destructive',
    icon: XCircle,
    getColor: (c) => c.destructive,
  },
  withdrawn: {
    label: 'Withdrawn',
    badgeClass: 'bg-muted border-border',
    textClass: 'text-muted-foreground',
    icon: XCircle,
    getColor: (c) => c.mutedForeground,
  },
  expired: {
    label: 'Expired',
    badgeClass: 'bg-muted border-border',
    textClass: 'text-muted-foreground',
    icon: Clock,
    getColor: (c) => c.mutedForeground,
  },
  checked_in: {
    label: 'Checked In',
    badgeClass: 'bg-primary/10 border-primary/30',
    textClass: 'text-primary',
    icon: CheckCircle2,
    getColor: (c) => c.primary,
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 border-emerald-300 dark:bg-success/15 dark:border-success/40',
    textClass: 'text-emerald-800 dark:text-success',
    icon: CheckCircle2,
    getColor: (c) => (c.success === '#059669' ? '#065F46' : c.success),
  },
};

export interface StatusPillProps {
  status: string;
  className?: string;
}

export function StatusPill({ status, className }: StatusPillProps) {
  const themeColors = useThemeColors();

  const config = STATUS_CONFIGS[status] ?? {
    label: status.replace(/_/g, ' '),
    badgeClass: 'bg-muted border-border',
    textClass: 'text-muted-foreground',
    icon: HelpCircle,
    getColor: (c: ThemeColors) => c.mutedForeground,
  };

  const Icon = config.icon;

  return (
    <View
      className={cn(
        'flex-row items-center self-start rounded-full border px-2.5 py-1',
        config.badgeClass,
        className,
      )}
      accessibilityRole="text"
      accessibilityLabel={`Status: ${config.label}`}
    >
      <Icon size={12} color={config.getColor(themeColors)} />
      <Text className={cn('ml-1.5 font-body-medium text-xs capitalize', config.textClass)}>
        {config.label}
      </Text>
    </View>
  );
}
