import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@/components/AppIcons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ConnectionBanner from '@/components/ConnectionBanner';
import { useColors } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';
import { resolveIdentityUsername } from '@/lib/crypto';
import type { ChatMessage, Contact } from '@/lib/types';

type FilterKind = 'all' | 'online' | 'unread' | 'queued';

function initials(name: string): string {
  return name
    .split(/s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function previewText(content: { kind: string; text?: string }): string {
  if (content.kind === 'image') return 'Photo attachment';
  if (content.kind === 'video') return 'Video attachment';
  if (content.kind === 'audio') return 'Voice note';
  if (content.kind === 'file') return 'Document attachment';
  return content.text ?? 'Encrypted message';
}

function formatChatTime(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);
  const isToday =
    now.getFullYear() === date.getFullYear() &&
    now.getMonth() === date.getMonth() &&
    now.getDate() === date.getDate();
  if (isToday) {
    return date.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function AnimatedChatRow({
  item,
  index,
  latest,
  unreadCount,
  queuedCount,
  isConnected,
  colors,
  onPress,
}: {
  item: Contact;
  index: number;
  latest?: ChatMessage;
  unreadCount: number;
  queuedCount: number;
  isConnected: boolean;
  colors: ReturnType<typeof useColors>;
  onPress: () => void;
}) {
  const mountAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(mountAnim, {
      toValue: 1,
      duration: 240,
      delay: Math.min(index * 45, 220),
      useNativeDriver: true,
    }).start();
  }, [index, mountAnim]);

  const translateY = mountAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 6,
    }).start();
  };

  return (
    <Animated.View
      style={{
        opacity: mountAnim,
        transform: [{ translateY }, { scale: pressScale }],
      }}
    >
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={({ pressed }) => [
          styles.contactRow,
          {
            backgroundColor: pressed ? colors.secondary : 'transparent',
          },
        ]}
        testID={`chat-${item.id}`}
      >
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <Text style={[styles.avatarText, { color: colors.accentForeground }]}>
            {initials(item.displayName)}
          </Text>
          {isConnected ? (
            <View
              style={[
                styles.presenceDot,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.background,
                },
              ]}
            />
          ) : null}
        </View>

        <View style={styles.contactCopy}>
          <View style={styles.nameLine}>
            <Text
              numberOfLines={1}
              style={[styles.contactName, { color: colors.foreground }]}
            >
              {item.displayName}
            </Text>
            {latest ? (
              <Text
                style={[
                  styles.time,
                  {
                    color:
                      unreadCount > 0 ? colors.primary : colors.mutedForeground,
                    fontWeight: unreadCount > 0 ? '700' : '500',
                  },
                ]}
              >
                {formatChatTime(latest.createdAt)}
              </Text>
            ) : null}
          </View>

          <View style={styles.previewLine}>
            {latest?.direction === 'outgoing' ? (
              <Text
                style={[
                  styles.tick,
                  {
                    color:
                      latest.status === 'queued'
                        ? colors.mutedForeground
                        : colors.primary,
                  },
                ]}
              >
                {latest.status === 'queued' ? '✓' : '✓✓'}
              </Text>
            ) : (
              <MaterialCommunityIcons
                name="lock-outline"
                size={12}
                color={colors.mutedForeground}
              />
            )}
            <Text
              numberOfLines={1}
              style={[
                styles.preview,
                {
                  color:
                    unreadCount > 0
                      ? colors.foreground
                      : colors.mutedForeground,
                  fontWeight: unreadCount > 0 ? '600' : '400',
                },
              ]}
            >
              {latest
                ? previewText(latest.content)
                : isConnected
                  ? 'Direct tunnel connected · Say hello'
                  : 'Waiting for peer · Tap to message'}
            </Text>

            {unreadCount > 0 ? (
              <View
                style={[
                  styles.unreadBadge,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.unreadBadgeText,
                    { color: colors.primaryForeground },
                  ]}
                >
                  {unreadCount}
                </Text>
              </View>
            ) : queuedCount > 0 ? (
              <View
                style={[
                  styles.queuedPill,
                  { backgroundColor: colors.secondary },
                ]}
              >
                <Text style={[styles.queuedPillText, { color: colors.mutedForeground }]}>
                  {queuedCount} queued
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function ChatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { contacts, messages, connectionStatus, identity } = useMessenger();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');

  const statsByContact = useMemo(() => {
    const latest = new Map<string, ChatMessage>();
    const unread = new Map<string, number>();
    const queued = new Map<string, number>();

    for (const message of messages) {
      latest.set(message.contactId, message);
      if (message.direction === 'incoming' && !message.readAt) {
        unread.set(message.contactId, (unread.get(message.contactId) ?? 0) + 1);
      }
      if (message.direction === 'outgoing' && message.status === 'queued') {
        queued.set(message.contactId, (queued.get(message.contactId) ?? 0) + 1);
      }
    }
    return { latest, unread, queued };
  }, [messages]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return [...contacts]
      .filter((contact) => {
        const handle = resolveIdentityUsername(contact).toLocaleLowerCase();
        if (
          !contact.displayName.toLocaleLowerCase().includes(query) &&
          !handle.includes(query)
        ) {
          return false;
        }
        if (filter === 'online') {
          return connectionStatus[contact.id] === 'connected';
        }
        if (filter === 'unread') {
          return (statsByContact.unread.get(contact.id) ?? 0) > 0;
        }
        if (filter === 'queued') {
          return (statsByContact.queued.get(contact.id) ?? 0) > 0;
        }
        return true;
      })
      .sort((left, right) => {
        const leftTime =
          statsByContact.latest.get(left.id)?.createdAt ?? left.addedAt;
        const rightTime =
          statsByContact.latest.get(right.id)?.createdAt ?? right.addedAt;
        return rightTime - leftTime;
      });
  }, [contacts, connectionStatus, filter, search, statsByContact]);

  const safeTop = Math.max(insets.top, 16);
  const myUsername = identity ? resolveIdentityUsername(identity) : 'node';

  const openContact = (contact: Contact) => {
    router.push({ pathname: '/chat/[id]', params: { id: contact.id } });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: safeTop + 8,
            backgroundColor: colors.panel,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.brandHeader}>
            <View style={[styles.brandBadge, { backgroundColor: colors.primary }]}>
              <Feather name="send" size={16} color={colors.primaryForeground} />
            </View>
            <View>
              <Text style={[styles.title, { color: colors.foreground }]}>
                P2P Messenger
              </Text>
              <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                @{myUsername} · End-to-end encrypted
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityLabel="Find people by @username"
            onPress={() => router.push('/(tabs)/contacts')}
            style={[
              styles.headerButton,
              { backgroundColor: colors.accent },
            ]}
          >
            <Feather
              name="user-plus"
              size={17}
              color={colors.accentForeground}
            />
          </Pressable>
        </View>

        <View
          style={[
            styles.searchWrap,
            { backgroundColor: colors.input, borderColor: colors.border },
          ]}
        >
          <Feather name="search" size={15} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search conversations"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
            returnKeyType="search"
            accessibilityLabel="Search conversations"
          />
          {search ? (
            <Pressable
              onPress={() => setSearch('')}
              accessibilityLabel="Clear search"
            >
              <Feather name="x" size={15} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ConnectionBanner />

      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', label: `All (${contacts.length})` },
            {
              key: 'online',
              label: `Online (${contacts.filter((c) => connectionStatus[c.id] === 'connected').length})`,
            },
            {
              key: 'unread',
              label: `Unread (${Array.from(statsByContact.unread.values()).reduce((a, b) => a + b, 0)})`,
            },
            {
              key: 'queued',
              label: `Queued (${Array.from(statsByContact.queued.values()).reduce((a, b) => a + b, 0)})`,
            },
          ] as Array<{ key: FilterKind; label: string }>
        ).map((pill) => {
          const active = filter === pill.key;
          return (
            <Pressable
              key={pill.key}
              onPress={() => setFilter(pill.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  {
                    color: active
                      ? colors.primaryForeground
                      : colors.mutedForeground,
                  },
                ]}
              >
                {pill.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        renderItem={({ item, index }) => (
          <AnimatedChatRow
            item={item}
            index={index}
            latest={statsByContact.latest.get(item.id)}
            unreadCount={statsByContact.unread.get(item.id) ?? 0}
            queuedCount={statsByContact.queued.get(item.id) ?? 0}
            isConnected={connectionStatus[item.id] === 'connected'}
            colors={colors}
            onPress={() => openContact(item)}
          />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Math.max(insets.bottom, 24) + 96 },
          filtered.length === 0 && styles.emptyList,
        ]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons
                name="message-lock-outline"
                size={28}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {search || filter !== 'all'
                ? 'No matching conversations'
                : 'Start with someone you trust'}
            </Text>
            <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>
              {search || filter !== 'all'
                ? 'Try clearing your search or switching the filter above.'
                : 'Search a friend’s @username in Contacts to start a direct encrypted chat with zero servers.'}
            </Text>
            {!search && filter === 'all' ? (
              <Pressable
                onPress={() => router.push('/(tabs)/contacts')}
                style={[styles.emptyButton, { backgroundColor: colors.primary }]}
              >
                <Feather name="plus" size={16} color={colors.primaryForeground} />
                <Text
                  style={[
                    styles.emptyButtonText,
                    { color: colors.primaryForeground },
                  ]}
                >
                  Find People by @username
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 1,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontSize: 13.5, paddingVertical: 0 },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 6,
  },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: 10,
    paddingTop: 4,
    gap: 2,
  },
  emptyList: { flexGrow: 1 },
  contactRow: {
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14.5, fontWeight: '700' },
  presenceDot: {
    width: 11,
    height: 11,
    borderWidth: 2,
    borderRadius: 6,
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  contactCopy: { flex: 1, gap: 4 },
  nameLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  contactName: {
    fontSize: 14.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  time: { fontSize: 11 },
  previewLine: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  preview: { flex: 1, fontSize: 12.5 },
  tick: { fontSize: 12, fontWeight: '800', letterSpacing: -1 },
  unreadBadge: {
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  queuedPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  queuedPillText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 34,
    paddingVertical: 44,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyCopy: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  emptyButton: {
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  emptyButtonText: { fontSize: 13, fontWeight: '700' },
});
