import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@/components/AppIcons';
import { router } from 'expo-router';
import ConnectionBanner from '@/components/ConnectionBanner';
import { useColors, useSafeInsets } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';
import type { CallLogEntry, CallMode } from '@/lib/types';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return 'No answer';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function formatCallDate(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (isToday) return `Today, ${timeStr}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

export default function CallHistoryScreen() {
  const colors = useColors();
  const insets = useSafeInsets();
  const { callLogs, contacts, connectionStatus, startCall, clearCallLogs } = useMessenger();
  const [filter, setFilter] = useState<'all' | 'missed'>('all');

  const missedCount = useMemo(
    () => callLogs.filter((c) => c.missed).length,
    [callLogs],
  );

  const filtered = useMemo(
    () => (filter === 'missed' ? callLogs.filter((c) => c.missed) : callLogs),
    [callLogs, filter],
  );

  const handleCallback = async (entry: CallLogEntry, mode: CallMode) => {
    const contact = contacts.find((c) => c.id === entry.contactId);
    if (!contact) {
      Alert.alert('Contact removed', 'Add this peer back in Contacts to call.');
      return;
    }
    if (connectionStatus[contact.id] !== 'connected') {
      router.push({ pathname: '/chat/[id]', params: { id: contact.id } });
      return;
    }
    try {
      await startCall(contact.id, mode);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not start call.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(msg);
      } else {
        Alert.alert('Call unavailable', msg);
      }
    }
  };

  const renderCallItem = ({ item }: { item: CallLogEntry }) => {
    const isConnected = connectionStatus[item.contactId] === 'connected';
    const iconName = item.missed
      ? 'phone-missed'
      : item.direction === 'incoming'
        ? 'phone-incoming'
        : 'phone-outgoing';

    return (
      <View
        style={[
          styles.callCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.avatar,
            {
              backgroundColor: item.missed
                ? 'rgba(201, 90, 86, 0.14)'
                : colors.accent,
            },
          ]}
        >
          <Text
            style={[
              styles.avatarText,
              { color: item.missed ? colors.destructive : colors.accentForeground },
            ]}
          >
            {initials(item.displayName)}
          </Text>
        </View>

        <View style={styles.copy}>
          <Text
            numberOfLines={1}
            style={[
              styles.name,
              { color: item.missed ? colors.destructive : colors.foreground },
            ]}
          >
            {item.displayName}
          </Text>
          <View style={styles.metaRow}>
            <Feather
              name={iconName}
              size={12}
              color={item.missed ? colors.destructive : colors.primary}
            />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {item.missed
                ? 'Missed'
                : item.direction === 'incoming'
                  ? 'Incoming'
                  : 'Outgoing'}{' '}
              · {item.missed ? 'Unanswered' : formatDuration(item.durationSec)}
            </Text>
          </View>
          <Text style={[styles.timeText, { color: colors.mutedForeground }]}>
            {formatCallDate(item.startedAt)}
          </Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => void handleCallback(item, 'voice')}
            accessibilityLabel={`Voice call ${item.displayName}`}
            style={[
              styles.callBtn,
              {
                backgroundColor: colors.secondary,
                opacity: isConnected ? 1 : 0.65,
              },
            ]}
          >
            <Feather name="phone" size={15} color={colors.accentForeground} />
          </Pressable>
          <Pressable
            onPress={() => void handleCallback(item, 'video')}
            accessibilityLabel={`Video call ${item.displayName}`}
            style={[
              styles.callBtn,
              {
                backgroundColor: colors.accent,
                opacity: isConnected ? 1 : 0.65,
              },
            ]}
          >
            <Feather name="video" size={15} color={colors.accentForeground} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            backgroundColor: colors.panel,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>
            Call History
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Direct DTLS-SRTP encrypted voice & video
          </Text>
        </View>

        <View style={styles.headerRight}>
          <View style={[styles.segment, { backgroundColor: colors.secondary }]}>
            {(['all', 'missed'] as const).map((tab) => {
              const active = filter === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setFilter(tab)}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active
                          ? colors.primaryForeground
                          : colors.mutedForeground,
                      },
                    ]}
                  >
                    {tab === 'all'
                      ? 'All'
                      : `Missed${missedCount > 0 ? ` (${missedCount})` : ''}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {callLogs.length > 0 ? (
            <Pressable
              onPress={() => void clearCallLogs()}
              accessibilityLabel="Clear call history"
              style={[styles.clearBtn, { backgroundColor: colors.secondary }]}
            >
              <Feather name="trash-2" size={14} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ConnectionBanner />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderCallItem}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + 96 },
          filtered.length === 0 && styles.emptyList,
        ]}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View
              style={[
                styles.emptyIcon,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Feather name="phone" size={26} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {filter === 'missed' ? 'No missed calls' : 'No recent calls'}
            </Text>
            <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>
              Peer-to-peer voice and video calls you place or receive will appear
              here with zero server call logs.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { fontSize: 11.5, marginTop: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  segment: {
    flexDirection: 'row',
    borderRadius: 99,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
  },
  segmentText: { fontSize: 11, fontWeight: '700' },
  clearBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 14, paddingTop: 12, gap: 8 },
  emptyList: { flexGrow: 1 },
  callCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '700' },
  copy: { flex: 1, gap: 2 },
  name: { fontSize: 14.5, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12 },
  timeText: { fontSize: 11 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  callBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 34,
    paddingVertical: 44,
  },
  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 16.5, fontWeight: '700', textAlign: 'center' },
  emptyCopy: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
});
