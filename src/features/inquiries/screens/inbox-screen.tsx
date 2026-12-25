import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MessageSquare, Bell, ChevronRight, ArrowLeft, CheckCheck } from 'lucide-react-native';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { BookingCardSkeleton } from '@/components/common/list-skeletons';
import { RubberSegment } from '@/components/common/rubber-segment';
import { formatRelativeIST } from '@/lib/dates';
import { cn } from '@/lib/cn';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '@/theme/use-theme-colors';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { flattenPages } from '@/api/pagination';
import { getErrorCode } from '@/api/errors';
import { threadDtoToViewModel } from '../mappers';
import { useInfiniteThreadsQuery } from '../queries';
import {
  useInfiniteNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} from '@/features/notifications';

interface InboxScreenProps {
  /** Show a back button (the student screen is pushed on a stack; the owner one is a tab). */
  showBack?: boolean;
}

export function InboxScreen({ showBack = false }: InboxScreenProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [activeTab, setActiveTab] = useState<'messages' | 'notifications'>('messages');

  const {
    data: threadsData,
    isLoading: isThreadsLoading,
    isError: isThreadsError,
    error: threadsError,
    refetch: refetchThreads,
    isRefetching: isThreadsRefetching,
  } = useInfiniteThreadsQuery();

  const {
    data: notificationsData,
    isLoading: isNotifsLoading,
    isError: isNotifsError,
    error: notifsError,
    refetch: refetchNotifs,
    isRefetching: isNotifsRefetching,
  } = useInfiniteNotificationsQuery();

  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  useRefreshOnFocus(() => {
    void refetchThreads();
    void refetchNotifs();
  });

  const threads = useMemo(
    () => flattenPages(threadsData?.pages).map(threadDtoToViewModel),
    [threadsData?.pages],
  );

  const notifications = useMemo(
    () => flattenPages(notificationsData?.pages),
    [notificationsData?.pages],
  );

  const unreadNotifsCount =
    notificationsData?.pages[0]?.unreadCount ??
    notifications.filter((n) => !n.read).length;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="border-b border-border bg-card px-4 py-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            {showBack ? (
              <TouchableOpacity
                onPress={() => router.back()}
                className="h-10 w-10 items-center justify-center rounded-full bg-muted"
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
              >
                <ArrowLeft size={18} color={colors.foreground} />
              </TouchableOpacity>
            ) : null}
            <Text className="font-heading text-h2 text-foreground">{t('tabs.inbox')}</Text>
          </View>

          {activeTab === 'notifications' && unreadNotifsCount > 0 && (
            <TouchableOpacity
              onPress={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              className="flex-row items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5"
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications read"
            >
              <CheckCheck size={14} color={colors.primary} />
              <Text className="font-body-semibold text-xs text-primary">Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Dynamic RubberSegment for Inbox Switching */}
        <View className="mt-3">
          <RubberSegment
            items={[
              { value: 'messages', label: `Messages (${threads.length})` },
              {
                value: 'notifications',
                label:
                  unreadNotifsCount > 0
                    ? `Alerts (${unreadNotifsCount} new)`
                    : `Alerts (${notifications.length})`,
              },
            ]}
            value={activeTab}
            onChange={(val) => setActiveTab(val as 'messages' | 'notifications')}
            trackColor={colors.muted}
            thumbColor={colors.card}
            textColor={colors.mutedForeground}
            activeTextColor={colors.foreground}
            size="md"
            radius={12}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
        refreshControl={
          <RefreshControl
            refreshing={activeTab === 'messages' ? isThreadsRefetching : isNotifsRefetching}
            onRefresh={() => {
              if (activeTab === 'messages') {
                void refetchThreads();
              } else {
                void refetchNotifs();
              }
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {activeTab === 'messages' ? (
          isThreadsLoading ? (
            <View className="gap-3">
              <BookingCardSkeleton />
              <BookingCardSkeleton />
            </View>
          ) : isThreadsError ? (
            <ErrorState
              code={getErrorCode(threadsError)}
              onRetry={() => refetchThreads()}
              className="py-12"
            />
          ) : threads.length === 0 ? (
            <EmptyState
              title="No messages yet"
              description="Contact owners directly from any room listing. Contact details are kept private."
              actionLabel="Find a Room"
              onAction={() => router.push('/(student)/(tabs)/explore')}
              icon={MessageSquare}
            />
          ) : (
            <View className="gap-2.5">
              {threads.map((thread) => (
                <TouchableOpacity
                  key={thread.id}
                  onPress={() => router.push(`/chat/${thread.id}`)}
                  className="shadow-elevation-1 flex-row items-center justify-between rounded-xl border border-border bg-card p-4"
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`Chat with ${thread.counterpartName} about ${thread.propertyTitle}`}
                >
                  <View className="flex-1 pr-3">
                    <View className="mb-1 flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2">
                        <Text className="font-body-semibold text-body text-foreground">
                          {thread.counterpartName}
                        </Text>
                        {thread.unreadCount > 0 && (
                          <View className="h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5">
                            <Text className="font-body-semibold text-[10px] text-primary-foreground">
                              {thread.unreadCount}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text className="font-body text-[11px] text-muted-foreground">
                        {formatRelativeIST(thread.lastMessageAt)}
                      </Text>
                    </View>

                    <Text className="mb-1 font-body-medium text-xs text-primary" numberOfLines={1}>
                      {thread.propertyTitle}
                    </Text>

                    <Text className="font-body text-xs text-muted-foreground" numberOfLines={1}>
                      {thread.lastMessageText}
                    </Text>
                  </View>

                  <ChevronRight size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : isNotifsLoading ? (
          <View className="gap-3">
            <BookingCardSkeleton />
            <BookingCardSkeleton />
          </View>
        ) : isNotifsError ? (
          <ErrorState
            code={getErrorCode(notifsError)}
            onRetry={() => refetchNotifs()}
            className="py-12"
          />
        ) : notifications.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="You will receive alerts here when owners reply to your booking applications or tours."
            icon={Bell}
          />
        ) : (
          <View className="gap-2.5">
            {notifications.map((notif) => (
              <TouchableOpacity
                key={notif.id}
                onPress={() => {
                  if (!notif.read) {
                    markReadMutation.mutate(notif.id);
                  }
                }}
                activeOpacity={0.85}
                className={cn(
                  'rounded-xl border p-4',
                  notif.read ? 'border-border bg-card' : 'border-primary/30 bg-primary/5',
                )}
              >
                <View className="mb-1 flex-row items-center justify-between">
                  <View className="flex-1 flex-row items-center gap-2 pr-2">
                    {!notif.read && <View className="h-2 w-2 rounded-full bg-primary" />}
                    <Text className="flex-1 font-body-semibold text-body text-foreground">
                      {notif.title}
                    </Text>
                  </View>
                  <Text className="font-body text-[11px] text-muted-foreground">
                    {formatRelativeIST(notif.createdAt)}
                  </Text>
                </View>
                <Text className="font-body text-xs leading-5 text-muted-foreground">
                  {notif.body}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
