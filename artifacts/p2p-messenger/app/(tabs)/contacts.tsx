import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@/components/AppIcons';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useColors, useSafeInsets } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';
import { resolveIdentityUsername } from '@/lib/crypto';
import type { Contact, DirectoryProfile } from '@/lib/types';

function avatarText(name: string) {
  return name
    .split(/s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function keyShortTag(signPublic: string): string {
  const clean = signPublic.toLowerCase().replace(/[^a-z0-9]/g, '');
  return (clean.slice(0, 4) || 'node').padEnd(4, '0');
}

export default function ContactsScreen() {
  const colors = useColors();
  const insets = useSafeInsets();
  const {
    identity,
    contacts,
    directoryProfiles,
    connectionStatus,
    refreshDirectory,
    addContact,
    renameContact,
    removeContact,
    reconnectContact,
  } = useMessenger();

  const [search, setSearch] = useState('');
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  const myUsername = identity ? resolveIdentityUsername(identity) : '';

  useEffect(() => {
    const timer = setTimeout(() => {
      refreshDirectory(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, refreshDirectory]);

  const query = search.trim().replace(/^@+/, '').toLowerCase();

  const filteredContacts = useMemo(() => {
    if (!query) return contacts;
    return contacts.filter((contact) => {
      const handle = resolveIdentityUsername(contact).toLowerCase();
      return (
        contact.displayName.toLowerCase().includes(query) ||
        handle.includes(query)
      );
    });
  }, [contacts, query]);

  const handleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (myUsername) {
      counts.set(myUsername.toLowerCase(), 1);
    }
    for (const c of contacts) {
      const h = resolveIdentityUsername(c).toLowerCase();
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    for (const p of directoryProfiles) {
      if (p.signPublic === identity?.signPublic) continue;
      if (contacts.some((c) => c.id === p.signPublic)) continue;
      const h = p.username.toLowerCase();
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    return counts;
  }, [directoryProfiles, contacts, identity?.signPublic, myUsername]);

  const discoverablePeople = useMemo(() => {
    const existingIds = new Set(contacts.map((c) => c.id));
    return directoryProfiles
      .filter((profile) => {
        if (existingIds.has(profile.signPublic)) return false;
        if (profile.signPublic === identity?.signPublic) return false;
        if (!query) return true;
        return (
          profile.displayName.toLowerCase().includes(query) ||
          profile.username.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => a.updatedAt - b.updatedAt);
  }, [directoryProfiles, contacts, identity?.signPublic, query]);

  const copyMyHandle = async () => {
    if (!myUsername) return;
    await Clipboard.setStringAsync(`@${myUsername}`);
    setCopiedHandle(true);
    setTimeout(() => setCopiedHandle(false), 1800);
  };

  const handleStartChatWithProfile = async (profile: DirectoryProfile) => {
    if (addingId) return;
    setAddingId(profile.signPublic);
    try {
      const contact = await addContact({
        signPublic: profile.signPublic,
        boxPublic: profile.boxPublic,
        displayName: profile.displayName,
        username: profile.username,
      });
      router.push({ pathname: '/chat/[id]', params: { id: contact.id } });
    } catch (reason) {
      Alert.alert(
        'Could not add contact',
        reason instanceof Error ? reason.message : 'Please try again.',
      );
    } finally {
      setAddingId(null);
    }
  };

  const promptRename = (contact: Contact) => {
    if (typeof Alert.prompt === "function") {
      Alert.prompt(
        "Set local nickname",
        `Choose a private local name for @${resolveIdentityUsername(contact)}`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Save",
            onPress: (val?: string) => {
              if (val !== undefined) void renameContact(contact.id, val);
            },
          },
        ],
        "plain-text",
        contact.alias ?? contact.displayName,
      );
    } else if (typeof window !== "undefined" && typeof window.prompt === "function") {
      const val = window.prompt(
        `Local nickname for @${resolveIdentityUsername(contact)}:`,
        contact.alias ?? contact.displayName,
      );
      if (val !== null) void renameContact(contact.id, val);
    }
  };

  const confirmRemove = (contact: Contact) => {
    Alert.alert(
      'Remove contact?',
      `${contact.displayName} and the chat history on this device will be removed.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => void removeContact(contact.id),
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 16) + 8,
            backgroundColor: colors.panel,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerTopRow}>
          <View>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Contacts
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Search by @username on decentralized relays
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Refresh directory"
            onPress={() => refreshDirectory(search)}
            style={[
              styles.refreshBtn,
              { backgroundColor: colors.accent },
            ]}
          >
            <Feather name="radio" size={14} color={colors.accentForeground} />
            <Text style={[styles.refreshBtnText, { color: colors.accentForeground }]}>
              Sync
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.search,
            { backgroundColor: colors.input, borderColor: colors.border },
          ]}
        >
          <Feather name="search" size={15} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by @username or name…"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.foreground }]}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} accessibilityLabel="Clear search">
              <Feather name="x-circle" size={15} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom, 24) + 96 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {myUsername ? (
          <Pressable
            onPress={() => void copyMyHandle()}
            style={[
              styles.myHandleCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.handleIconBox, { backgroundColor: colors.accent }]}>
              <Feather name="at-sign" size={17} color={colors.accentForeground} />
            </View>
            <View style={styles.handleCopy}>
              <Text style={[styles.handleLabel, { color: colors.mutedForeground }]}>
                Your handle
              </Text>
              <Text style={[styles.handleValue, { color: colors.foreground }]}>
                @{myUsername}
              </Text>
            </View>
            <View
              style={[
                styles.copyPill,
                { backgroundColor: colors.secondary },
              ]}
            >
              <Feather
                name={copiedHandle ? 'check' : 'copy'}
                size={13}
                color={colors.primary}
              />
              <Text style={[styles.copyPillText, { color: colors.foreground }]}>
                {copiedHandle ? 'Copied' : 'Copy'}
              </Text>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
            {query ? 'Directory results' : 'People online now'}
          </Text>
          <View
            style={[
              styles.countBadge,
              { backgroundColor: colors.accent },
            ]}
          >
            <Text style={[styles.countBadgeText, { color: colors.accentForeground }]}>
              {discoverablePeople.length}
            </Text>
          </View>
        </View>

        {discoverablePeople.length > 0 ? (
          <View style={styles.sectionList}>
            {discoverablePeople.map((profile) => {
              const isAdding = addingId === profile.signPublic;
              return (
                <View
                  key={profile.signPublic}
                  style={[
                    styles.contactCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.contactMain}>
                    <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
                      <Text
                        style={[
                          styles.avatarText,
                          { color: colors.accentForeground },
                        ]}
                      >
                        {avatarText(profile.displayName)}
                      </Text>
                      <View
                        style={[
                          styles.presenceDot,
                          {
                            backgroundColor: colors.primary,
                            borderColor: colors.card,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.copy}>
                      <Text
                        numberOfLines={1}
                        style={[styles.name, { color: colors.foreground }]}
                      >
                        {profile.displayName}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text
                          numberOfLines={1}
                          style={[styles.usernameSub, { color: colors.primary }]}
                        >
                          @{profile.username} #{keyShortTag(profile.signPublic)}
                        </Text>
                        {(handleCounts.get(profile.username.toLowerCase()) ?? 0) > 1 ? (
                          <View
                            style={{
                              backgroundColor: 'rgba(217, 119, 6, 0.15)',
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 6,
                            }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#D97706' }}>
                              Duplicate handle · Verify key
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => void handleStartChatWithProfile(profile)}
                    disabled={isAdding}
                    style={[
                      styles.messagePillBtn,
                      {
                        backgroundColor: colors.primary,
                        opacity: isAdding ? 0.65 : 1,
                      },
                    ]}
                  >
                    <Feather
                      name="message-circle"
                      size={14}
                      color={colors.primaryForeground}
                    />
                    <Text
                      style={[
                        styles.messagePillText,
                        { color: colors.primaryForeground },
                      ]}
                    >
                      {isAdding ? 'Adding…' : 'Message'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : (
          <View
            style={[
              styles.directoryHintCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <MaterialCommunityIcons
              name="account-search-outline"
              size={20}
              color={colors.primary}
            />
            <Text style={[styles.directoryHintText, { color: colors.mutedForeground }]}>
              {query
                ? `No new users matching "@${query}" found yet. Ask your friend to open P2P Messenger so their @username publishes.`
                : 'Type a friend’s @username above to discover their signed identity and start an encrypted chat.'}
            </Text>
          </View>
        )}

        <View style={[styles.sectionHeader, { marginTop: 18 }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
            Saved contacts ({filteredContacts.length})
          </Text>
        </View>

        {filteredContacts.length > 0 ? (
          <View style={styles.sectionList}>
            {filteredContacts.map((item) => {
              const status = connectionStatus[item.id] ?? 'searching';
              const isConnected = status === 'connected';
              const handle = resolveIdentityUsername(item);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.contactCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: '/chat/[id]', params: { id: item.id } })
                    }
                    style={styles.contactMain}
                  >
                    <View
                      style={[styles.avatar, { backgroundColor: colors.accent }]}
                    >
                      <Text
                        style={[
                          styles.avatarText,
                          { color: colors.accentForeground },
                        ]}
                      >
                        {avatarText(item.displayName)}
                      </Text>
                      {isConnected ? (
                        <View
                          style={[
                            styles.presenceDot,
                            {
                              backgroundColor: colors.primary,
                              borderColor: colors.card,
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                    <View style={styles.copy}>
                      <View style={styles.nameRow}>
                        <Text
                          numberOfLines={1}
                          style={[styles.name, { color: colors.foreground }]}
                        >
                          {item.displayName}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: isConnected
                                ? colors.accent
                                : colors.secondary,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              {
                                color: isConnected
                                  ? colors.accentForeground
                                  : colors.mutedForeground,
                              },
                            ]}
                          >
                            {isConnected ? 'Online' : 'Syncing'}
                          </Text>
                        </View>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[styles.status, { color: colors.mutedForeground }]}
                      >
                        @{handle} · {isConnected ? 'Encrypted tunnel live' : 'Tap to message'}
                      </Text>
                    </View>
                  </Pressable>

                  {!isConnected ? (
                    <Pressable
                      accessibilityLabel={`Ping ${item.displayName}`}
                      onPress={() => void reconnectContact(item.id)}
                      style={[
                        styles.actionIconBtn,
                        { backgroundColor: colors.secondary },
                      ]}
                    >
                      <Feather name="refresh-cw" size={14} color={colors.primary} />
                    </Pressable>
                  ) : null}

                  <Pressable
                    accessibilityLabel={`Rename ${item.displayName}`}
                    onPress={() => promptRename(item)}
                    style={styles.removeButton}
                  >
                    <Feather
                      name="edit-2"
                      size={15}
                      color={colors.mutedForeground}
                    />
                  </Pressable>

                  <Pressable
                    accessibilityLabel={`Remove ${item.displayName}`}
                    onPress={() => confirmRemove(item)}
                    style={styles.removeButton}
                  >
                    <Feather
                      name="user-minus"
                      size={15}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {query ? 'No saved contacts match' : 'No saved contacts yet'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Search any friend’s @username above and tap Message to start an
              end-to-end encrypted chat automatically.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { fontSize: 11.5, marginTop: 1 },
  refreshBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '700' },
  search: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 0, fontSize: 13.5 },
  scrollBody: { paddingHorizontal: 14, paddingTop: 12 },
  myHandleCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 16,
  },
  handleIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleCopy: { flex: 1 },
  handleLabel: { fontSize: 11, fontWeight: '500' },
  handleValue: { fontSize: 14.5, fontWeight: '700', marginTop: 1 },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  copyPillText: { fontSize: 12, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: { fontSize: 12, fontWeight: '600' },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  countBadgeText: { fontSize: 11, fontWeight: '700' },
  sectionList: { gap: 8 },
  directoryHintCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  directoryHintText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  contactCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contactMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13.5, fontWeight: '700' },
  presenceDot: {
    width: 11,
    height: 11,
    borderWidth: 2,
    borderRadius: 6,
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  copy: { flex: 1, gap: 2 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  name: { fontSize: 14.5, fontWeight: '600', flexShrink: 1 },
  usernameSub: { fontSize: 12.5, fontWeight: '600' },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  status: { fontSize: 12 },
  messagePillBtn: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  messagePillText: { fontSize: 12.5, fontWeight: '700' },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 18,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700' },
  emptyText: {
    textAlign: 'center',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 6,
  },
});
