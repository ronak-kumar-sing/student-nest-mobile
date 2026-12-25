import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { RentActions } from '@/features/inquiries/components/rent-actions';
import { ArrowLeft, Send, ShieldCheck, Lock } from 'lucide-react-native';
import { formatIST } from '@/lib/dates';
import { cn } from '@/lib/cn';
import { useThemeColors } from '@/theme/use-theme-colors';
import { flattenPages } from '@/api/pagination';
import { createIdempotencyKey } from '@/api/http';
import { getErrorCode } from '@/api/errors';
import { useSessionStore } from '@/stores/session';
import { getMockCurrentUserId } from '@/api/mock/adapters';
import { ErrorState } from '@/components/common/error-state';
import { BookingCardSkeleton } from '@/components/common/list-skeletons';
import {
  useInfiniteThreadsQuery,
  useInfiniteThreadMessagesQuery,
  useSendMessageMutation,
  useMarkThreadReadMutation,
  threadDtoToViewModel,
} from '@/features/inquiries';

export default function ChatScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const colors = useThemeColors();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const sessionUser = useSessionStore((s) => s.user);
  const role = useSessionStore((s) => s.role);
  const currentUserId =
    sessionUser?.id ?? getMockCurrentUserId(role === 'owner' ? 'owner' : 'student');

  const { data: threadsData } = useInfiniteThreadsQuery();
  const thread = useMemo(() => {
    const all = flattenPages(threadsData?.pages);
    const match = all.find((t) => t.id === threadId);
    return match ? threadDtoToViewModel(match) : null;
  }, [threadsData?.pages, threadId]);

  const {
    data: messagesData,
    isLoading,
    isError,
    error,
    refetch,
  } = useInfiniteThreadMessagesQuery(threadId ?? '');

  const sendMessageMutation = useSendMessageMutation();
  const markReadMutation = useMarkThreadReadMutation();

  const [inputText, setInputText] = useState('');

  // Mark thread read on open when unreadCount > 0
  useEffect(() => {
    if (threadId && thread && thread.unreadCount > 0) {
      markReadMutation.mutate(threadId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId, thread?.unreadCount]);

  // Backend returns newest-first; render oldest-at-top -> newest-at-bottom
  const orderedMessages = useMemo(() => {
    const raw = flattenPages(messagesData?.pages);
    return [...raw].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [messagesData?.pages]);

  const isClosedOrBlocked = thread?.status === 'closed' || thread?.status === 'blocked';

  const handleSend = async (offerText?: string) => {
    const trimmed = offerText ?? inputText.trim();
    if (!trimmed || !threadId || sendMessageMutation.isPending || isClosedOrBlocked) return false;

    if (!offerText) setInputText('');
    try {
      await sendMessageMutation.mutateAsync({
        threadId,
        data: { text: trimmed },
        idempotencyKey: createIdempotencyKey(),
      });
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);
      return true;
    } catch {
      // Restore draft if sending failed
      if (!offerText) setInputText(trimmed);
      return false;
    }
  };

  const handleWebKeyPress: NonNullable<TextInputProps['onKeyPress']> = (e) => {
    if (Platform.OS === 'web') {
      const nativeEvent = e.nativeEvent as { key?: string; shiftKey?: boolean };
      if (nativeEvent.key === 'Enter' && !nativeEvent.shiftKey) {
        e.preventDefault?.();
        void handleSend();
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border bg-card px-4 py-3">
        <View className="flex-1 flex-row items-center">
          <TouchableOpacity
            onPress={() => router.back()}
            className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={18} color={colors.foreground} />
          </TouchableOpacity>
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <Text className="font-body-semibold text-body text-foreground" numberOfLines={1}>
                {thread?.counterpartName ?? 'Conversation'}
              </Text>
              <ShieldCheck size={14} color={colors.success} />
            </View>
            <Text className="font-body text-[11px] text-muted-foreground" numberOfLines={1}>
              {thread ? `${thread.propertyTitle} • 0% Brokerage` : 'Direct chat • 0% Brokerage'}
            </Text>
          </View>
        </View>
      </View>

      {/* Masked Contact Notice Banner */}
      <View className="flex-row items-center justify-center gap-1.5 border-b border-border bg-muted/70 px-4 py-2">
        <Lock size={12} color={colors.mutedForeground} />
        <Text className="flex-1 text-center font-body text-[11px] text-muted-foreground">
          Contact details are hidden in chat to protect your privacy until booking or tour approval.
        </Text>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        {isLoading ? (
          <View className="gap-3 p-4 flex-1">
            <BookingCardSkeleton />
            <BookingCardSkeleton />
          </View>
        ) : isError ? (
          <ErrorState
            code={getErrorCode(error)}
            onRetry={() => refetch()}
            className="flex-1"
          />
        ) : (
          <ScrollView
            ref={scrollViewRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
            className="flex-1"
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: false })}
          >
            <View className="gap-3">
              {orderedMessages.map((msg) => {
                const isMine = msg.senderId === currentUserId;
                return (
                  <View
                    key={msg.id}
                    className={cn(
                      'max-w-[80%] rounded-2xl p-3.5',
                      isMine
                        ? 'self-end rounded-tr-none bg-primary'
                        : 'shadow-elevation-1 self-start rounded-tl-none border border-border bg-card',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-body text-sm leading-5',
                        isMine ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {msg.text}
                    </Text>
                    {msg.redacted && (
                      <Text
                        className={cn(
                          'mt-1 font-body text-[10px] italic',
                          isMine ? 'text-primary-foreground/80' : 'text-muted-foreground',
                        )}
                      >
                        Contact info masked for safety
                      </Text>
                    )}
                    <Text
                      className={cn(
                        'mt-1 font-body text-[10px]',
                        isMine ? 'text-right text-primary-foreground/75' : 'text-muted-foreground',
                      )}
                    >
                      {formatIST(msg.createdAt, 'hh:mm a')}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}

        {!isClosedOrBlocked && !isLoading && !isError && (
          <View className="bg-card p-3"><RentActions uid={currentUserId} latest={orderedMessages.at(-1)}
            pending={sendMessageMutation.isPending} onSend={handleSend} /></View>
        )}
        {/* Input Bar */}
        <View className="flex-row items-center gap-2 border-t border-border bg-card p-3">
          <TextInput
            placeholder={
              isClosedOrBlocked
                ? `This conversation is ${thread?.status}`
                : 'Type a message...'
            }
            placeholderTextColor={colors.mutedForeground}
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={() => {
              void handleSend();
            }}
            onKeyPress={handleWebKeyPress}
            returnKeyType="send"
            editable={!isClosedOrBlocked}
            className="flex-1 rounded-full border border-border bg-muted px-4 py-2.5 font-body text-sm text-foreground"
            accessibilityLabel="Message input"
          />
          <TouchableOpacity
            onPress={() => {
              void handleSend();
            }}
            disabled={!inputText.trim() || sendMessageMutation.isPending || isClosedOrBlocked}
            className={cn(
              'h-10 w-10 items-center justify-center rounded-full',
              inputText.trim() && !isClosedOrBlocked ? 'bg-primary' : 'bg-muted',
            )}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            {sendMessageMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Send
                size={16}
                color={
                  inputText.trim() && !isClosedOrBlocked
                    ? colors.primaryForeground
                    : colors.mutedForeground
                }
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
