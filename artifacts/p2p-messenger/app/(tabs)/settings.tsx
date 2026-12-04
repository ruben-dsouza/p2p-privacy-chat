import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@/components/AppIcons';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ConnectionBanner from '@/components/ConnectionBanner';
import { useColors, useThemeSettings } from '@/hooks/useColors';
import { THEME_OPTIONS } from '@/constants/colors';
import { useMessenger } from '@/context/MessengerContext';
import { decryptIdentityBackup, encryptIdentityBackup, resolveIdentityUsername } from '@/lib/crypto';
import { playNotificationChime } from '@/lib/notifications';

type BackupMode = 'export' | 'import' | null;

export default function SettingsScreen() {
  const colors = useColors();
  const { themeId, themeMode, setThemeId, setThemeMode } = useThemeSettings();
  const insets = useSafeAreaInsets();
  const {
    identity,
    contacts,
    connectionStatus,
    nodeStatus,
    reconnecting,
    preferences,
    notificationPermission,
    updatePreferences,
    requestNotifications,
    reconnectAll,
    updateUsername,
    restoreIdentity,
    wipe,
  } = useMessenger();

  const [backupMode, setBackupMode] = useState<BackupMode>(null);
  const [passphrase, setPassphrase] = useState('');
  const [backupText, setBackupText] = useState('');
  const [resultText, setResultText] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");

  const myUsername = identity ? resolveIdentityUsername(identity) : "";
  const connectedCount = contacts.filter(
    (c) => connectionStatus[c.id] === 'connected',
  ).length;

  const copy = async (value: string, label: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(label);
    setTimeout(() => setCopied(null), 1800);
  };

  const openBackup = (mode: Exclude<BackupMode, null>) => {
    setBackupMode(mode);
    setPassphrase('');
    setBackupText('');
    setResultText('');
  };

  const createBackup = async () => {
    if (!identity) return;
    setBusy(true);
    setResultText('');
    try {
      const encrypted = await encryptIdentityBackup(identity, passphrase);
      setBackupText(encrypted);
      setResultText(
        'Encrypted backup ready. Store it somewhere safe; it cannot be opened without the passphrase.',
      );
    } catch (error) {
      setResultText(
        error instanceof Error ? error.message : 'Backup could not be created.',
      );
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async () => {
    setBusy(true);
    setResultText('');
    try {
      const restored = await decryptIdentityBackup(backupText, passphrase);
      await restoreIdentity(restored);
      setResultText(`Identity restored as ${restored.displayName}.`);
    } catch (error) {
      setResultText(
        error instanceof Error ? error.message : 'Backup could not be restored.',
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmWipe = () => {
    Alert.alert(
      'Wipe local data?',
      'This permanently removes your identity keys, contacts, chat history, and queued messages from this device. It cannot be undone without an exported identity backup.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe this device',
          style: 'destructive',
          onPress: () => {
            void wipe().catch((error: unknown) =>
              Alert.alert(
                'Could not wipe data',
                error instanceof Error
                  ? error.message
                  : 'Close other open app tabs, then try again.',
              ),
            );
          },
        },
      ],
    );
  };

  const handleToggleNotifications = async (nextValue: boolean) => {
    if (nextValue && notificationPermission !== 'granted') {
      const granted = await requestNotifications();
      if (!granted && notificationPermission === 'denied') {
        Alert.alert(
          'Notifications blocked',
          'Allow notification permission in your browser or Android App Info settings to receive background alerts.',
        );
      }
    }
    await updatePreferences({ notificationsEnabled: nextValue });
  };

  const handleToggleSound = async (nextValue: boolean) => {
    await updatePreferences({ soundEnabled: nextValue });
    if (nextValue) {
      playNotificationChime('message');
    }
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
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>
            Settings
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Node identity, privacy & appearance
          </Text>
        </View>
        <View style={[styles.shield, { backgroundColor: colors.accent }]}>
          <MaterialCommunityIcons
            name="shield-lock-outline"
            size={19}
            color={colors.accentForeground}
          />
        </View>
      </View>

      <ConnectionBanner />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 24) + 96,
        }}
        showsVerticalScrollIndicator={false}
      >
        {identity ? (
          <View
            style={[
              styles.identityCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.identityTitleRow}>
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <Text
                  style={[styles.avatarLetter, { color: colors.primaryForeground }]}
                >
                  {identity.displayName.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={styles.identityName}>
                <View style={styles.nameBadgeRow}>
                  <Text style={[styles.name, { color: colors.foreground }]}>
                    {identity.displayName}
                  </Text>
                  <View
                    style={[
                      styles.nodeBadge,
                      { backgroundColor: colors.accent },
                    ]}
                  >
                    <Text style={[styles.nodeBadgeText, { color: colors.accentForeground }]}>
                      Local node
                    </Text>
                  </View>
                </View>
                <Text style={[styles.local, { color: colors.mutedForeground }]}>
                  Ed25519 + X25519 identity · Zero server account
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.keyBox,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.keyHeaderRow}>
                <Text style={[styles.keyLabel, { color: colors.mutedForeground }]}>
                  Your @username handle
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Pressable
                    onPress={() => {
                      setUsernameDraft(myUsername);
                      setEditingUsername((prev) => !prev);
                    }}
                    style={styles.copyInlineBtn}
                  >
                    <Feather name="edit-2" size={12} color={colors.primary} />
                    <Text style={[styles.copyInlineText, { color: colors.primary }]}>
                      {editingUsername ? "Cancel" : "Edit"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void copy("@" + myUsername, "username")}
                    style={styles.copyInlineBtn}
                  >
                    <Feather
                      name={copied === "username" ? "check" : "copy"}
                      size={12}
                      color={colors.primary}
                    />
                    <Text style={[styles.copyInlineText, { color: colors.primary }]}>
                      {copied === "username" ? "Copied" : "Copy"}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {editingUsername ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                  <TextInput
                    value={usernameDraft}
                    onChangeText={setUsernameDraft}
                    placeholder="your.username"
                    placeholderTextColor={colors.mutedForeground}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={{
                      flex: 1,
                      height: 38,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                      color: colors.foreground,
                      paddingHorizontal: 10,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  />
                  <Pressable
                    onPress={async () => {
                      try {
                        await updateUsername(usernameDraft);
                        setEditingUsername(false);
                      } catch (e) {
                        Alert.alert("Invalid username", e instanceof Error ? e.message : "Try another handle.");
                      }
                    }}
                    style={{
                      height: 38,
                      paddingHorizontal: 14,
                      borderRadius: 10,
                      backgroundColor: colors.primary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: colors.primaryForeground, fontSize: 12, fontWeight: "700" }}>
                      Save
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Text
                  selectable
                  style={[styles.keyText, { color: colors.primary, fontSize: 14, fontWeight: "700" }]}
                >
                  @{myUsername}
                </Text>
              )}
            </View>

            <View
              style={[
                styles.keyBox,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.keyHeaderRow}>
                <Text style={[styles.keyLabel, { color: colors.mutedForeground }]}>
                  Public signing key
                </Text>
                <Pressable
                  onPress={() => void copy(identity.signPublic, 'peer')}
                  style={styles.copyInlineBtn}
                >
                  <Feather
                    name={copied === 'peer' ? 'check' : 'copy'}
                    size={12}
                    color={colors.primary}
                  />
                  <Text style={[styles.copyInlineText, { color: colors.primary }]}>
                    {copied === 'peer' ? 'Copied' : 'Copy key'}
                  </Text>
                </Pressable>
              </View>
              <Text
                selectable
                numberOfLines={1}
                style={[styles.keyText, { color: colors.foreground }]}
              >
                {identity.signPublic}
              </Text>
            </View>
          </View>
        ) : null}

        <Text style={[styles.section, { color: colors.mutedForeground }]}>
          Appearance & accent
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.card, borderColor: colors.border, padding: 14, gap: 14 },
          ]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
                <Feather name={themeMode === "dark" ? "moon" : "sun"} size={17} color={colors.accentForeground} />
              </View>
              <View>
                <Text style={[styles.rowTitle, { color: colors.foreground }]}>Theme mode</Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                  {themeMode === "dark" ? "Charcoal slate dark" : "Warm stone light"}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", backgroundColor: colors.secondary, borderRadius: 99, padding: 3, gap: 4 }}>
              {(["light", "dark"] as const).map((m) => {
                const active = themeMode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setThemeMode(m)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 99,
                      backgroundColor: active ? colors.primary : "transparent",
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.primaryForeground : colors.mutedForeground }}>
                      {m === "light" ? "Light" : "Dark"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border, marginLeft: 0 }]} />

          <View style={{ gap: 10 }}>
            <Text style={[styles.rowTitle, { color: colors.foreground }]}>Accent palette</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {THEME_OPTIONS.map((t) => {
                const selected = themeId === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => setThemeId(t.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 99,
                      backgroundColor: selected ? colors.accent : colors.secondary,
                      borderWidth: 1.5,
                      borderColor: selected ? t.swatch : colors.border,
                    }}
                  >
                    <View
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 7,
                        backgroundColor: t.swatch,
                      }}
                    />
                    <Text style={{ fontSize: 12.5, fontWeight: selected ? "700" : "500", color: colors.foreground }}>
                      {t.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <Text style={[styles.section, { color: colors.mutedForeground }]}>
          Discovery & incognito
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <Feather name="eye" size={17} color={colors.accentForeground} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Listed in public @username directory
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                Turn off to stay invisible in search while messaging existing contacts
              </Text>
            </View>
            <Switch
              value={preferences.publicDirectoryEnabled !== false}
              onValueChange={(val) =>
                void updatePreferences({ publicDirectoryEnabled: val })
              }
              trackColor={{ false: colors.secondary, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <Feather name="user-x" size={17} color={colors.accentForeground} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Incognito contact requests
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                Send a random Guest alias instead of your profile name when knocking
              </Text>
            </View>
            <Switch
              value={preferences.incognitoMode === true}
              onValueChange={(val) =>
                void updatePreferences({ incognitoMode: val })
              }
              trackColor={{ false: colors.secondary, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text style={[styles.section, { color: colors.mutedForeground }]}>
          Notifications & chat preferences
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <Feather name="bell" size={17} color={colors.accentForeground} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Message & call notifications
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                {notificationPermission === 'granted'
                  ? 'System & in-app alerts active'
                  : notificationPermission === 'denied'
                    ? 'In-app alerts active · Browser/OS permission blocked'
                    : 'Show alerts when new messages or calls arrive'}
              </Text>
            </View>
            <Switch
              value={preferences.notificationsEnabled}
              onValueChange={(val) => void handleToggleNotifications(val)}
              trackColor={{ false: colors.secondary, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <Feather name="volume-2" size={17} color={colors.accentForeground} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Sound & vibration
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                Play chime & vibrate on incoming messages and calls
              </Text>
            </View>
            <Switch
              value={preferences.soundEnabled}
              onValueChange={(val) => void handleToggleSound(val)}
              trackColor={{ false: colors.secondary, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <MaterialCommunityIcons
                name="check-all"
                size={18}
                color={colors.accentForeground}
              />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Read receipts
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                Let contacts know when you have opened their messages
              </Text>
            </View>
            <Switch
              value={preferences.readReceiptsEnabled}
              onValueChange={(val) =>
                void updatePreferences({ readReceiptsEnabled: val })
              }
              trackColor={{ false: colors.secondary, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <Feather name="message-square" size={17} color={colors.accentForeground} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Typing indicators
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                Share live typing status over active P2P tunnels
              </Text>
            </View>
            <Switch
              value={preferences.typingIndicatorsEnabled}
              onValueChange={(val) =>
                void updatePreferences({ typingIndicatorsEnabled: val })
              }
              trackColor={{ false: colors.secondary, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text style={[styles.section, { color: colors.mutedForeground }]}>
          P2P mesh & signaling
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
              <MaterialCommunityIcons
                name="transit-connection-variant"
                size={18}
                color={colors.accentForeground}
              />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>
                Nostr + WebTorrent discovery
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                {nodeStatus === 'offline'
                  ? 'Device offline — waiting for network'
                  : `${connectedCount} of ${contacts.length} peer${contacts.length === 1 ? '' : 's'} connected · 5s keepalive active`}
              </Text>
            </View>
            <Pressable
              onPress={() => void reconnectAll()}
              disabled={reconnecting}
              style={[
                styles.resyncBtn,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
            >
              {reconnecting ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[styles.resyncBtnText, { color: colors.foreground }]}>
                  Resync
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        <Text style={[styles.section, { color: colors.mutedForeground }]}>
          Identity & key backup
        </Text>
        <Pressable
          onPress={() => openBackup('export')}
          style={[
            styles.row,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
            <Feather name="download" size={17} color={colors.accentForeground} />
          </View>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: colors.foreground }]}>
              Export identity backup
            </Text>
            <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
              Encrypt your private keys with a passphrase
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
        </Pressable>
        <Pressable
          onPress={() => openBackup('import')}
          style={[
            styles.row,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              marginTop: 8,
            },
          ]}
        >
          <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
            <Feather name="upload" size={17} color={colors.accentForeground} />
          </View>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: colors.foreground }]}>
              Import identity backup
            </Text>
            <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
              Restore an existing peer identity onto this device
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
        </Pressable>

        <Text
          style={[
            styles.section,
            { color: colors.destructive, marginTop: 20 },
          ]}
        >
          Danger zone
        </Text>
        <Pressable
          onPress={confirmWipe}
          style={[
            styles.wipeRow,
            { backgroundColor: colors.card, borderColor: colors.destructive },
          ]}
        >
          <View style={[styles.rowIcon, { backgroundColor: 'rgba(201, 90, 86, 0.14)' }]}>
            <Feather name="trash-2" size={17} color={colors.destructive} />
          </View>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: colors.destructive }]}>
              Wipe local device data
            </Text>
            <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
              Permanently erase keys, contacts, history, and queued outbox
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color={colors.destructive} />
        </Pressable>
        <Text style={[styles.version, { color: colors.mutedForeground }]}>
          P2P Messenger · End-to-End Encrypted · Local-First
        </Text>
      </ScrollView>

      <Modal
        visible={backupMode !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setBackupMode(null)}
      >
        <View
          style={[styles.modalShade, { backgroundColor: 'rgba(0,0,0,0.65)' }]}
        >
          <View
            style={[
              styles.modal,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 20) + 16,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                  {backupMode === 'export'
                    ? 'Export identity backup'
                    : 'Import identity backup'}
                </Text>
                <Text
                  style={[
                    styles.rowSub,
                    { color: colors.mutedForeground, marginTop: 4 },
                  ]}
                >
                  {backupMode === 'export'
                    ? 'Your private keys are encrypted before export.'
                    : 'Restoring replaces the current local identity.'}
                </Text>
              </View>
              <Pressable
                onPress={() => setBackupMode(null)}
                accessibilityLabel="Close backup"
              >
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            {backupMode === 'import' ? (
              <TextInput
                value={backupText}
                onChangeText={setBackupText}
                placeholder="Paste encrypted backup JSON"
                placeholderTextColor={colors.mutedForeground}
                multiline
                autoCapitalize="none"
                style={[
                  styles.backupInput,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.input,
                    borderColor: colors.border,
                  },
                ]}
              />
            ) : null}
            <TextInput
              value={passphrase}
              onChangeText={setPassphrase}
              placeholder="Backup passphrase (10+ characters)"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              style={[
                styles.passInput,
                {
                  color: colors.foreground,
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                },
              ]}
            />
            {backupMode === 'export' ? (
              <>
                <Pressable
                  onPress={() => void createBackup()}
                  disabled={busy || passphrase.length < 10}
                  style={[
                    styles.modalAction,
                    {
                      backgroundColor: colors.primary,
                      opacity: busy || passphrase.length < 10 ? 0.55 : 1,
                    },
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.primaryForeground} />
                  ) : (
                    <Text
                      style={[
                        styles.modalActionText,
                        { color: colors.primaryForeground },
                      ]}
                    >
                      Create encrypted backup
                    </Text>
                  )}
                </Pressable>
                {backupText ? (
                  <>
                    <TextInput
                      value={backupText}
                      editable={false}
                      multiline
                      style={[
                        styles.backupOutput,
                        {
                          color: colors.mutedForeground,
                          backgroundColor: colors.input,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={() => void copy(backupText, 'backup')}
                      style={[
                        styles.modalAction,
                        { backgroundColor: colors.secondary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modalActionText,
                          { color: colors.foreground },
                        ]}
                      >
                        {copied === 'backup' ? 'Backup copied' : 'Copy backup'}
                      </Text>
                    </Pressable>
                  </>
                ) : null}
              </>
            ) : (
              <Pressable
                onPress={() => void importBackup()}
                disabled={busy || !backupText.trim() || !passphrase}
                style={[
                  styles.modalAction,
                  {
                    backgroundColor: colors.primary,
                    opacity:
                      busy || !backupText.trim() || !passphrase ? 0.55 : 1,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.primaryForeground} />
                ) : (
                  <Text
                    style={[
                      styles.modalActionText,
                      { color: colors.primaryForeground },
                    ]}
                  >
                    Restore identity
                  </Text>
                )}
              </Pressable>
            )}
            {resultText ? (
              <Text
                style={[
                  styles.result,
                  {
                    color:
                      resultText.includes('could not') ||
                      resultText.includes('Check')
                        ? colors.destructive
                        : colors.primary,
                  },
                ]}
              >
                {resultText}
              </Text>
            ) : null}
          </View>
        </View>
      </Modal>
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
  },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { fontSize: 11.5, marginTop: 1 },
  shield: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 15,
    gap: 12,
  },
  identityTitleRow: {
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
  avatarLetter: { fontSize: 17, fontWeight: '700' },
  identityName: { flex: 1, gap: 3 },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: { fontSize: 15.5, fontWeight: '700' },
  nodeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  nodeBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  local: { fontSize: 11.5 },
  keyBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  keyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  keyLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  copyInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  copyInlineText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  keyText: {
    fontSize: 11.5,
    fontFamily: 'monospace',
  },
  section: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  groupCard: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  switchRow: {
    minHeight: 64,
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  row: {
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 62,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 13.5, fontWeight: '600' },
  rowSub: { fontSize: 11.5, lineHeight: 15.5 },
  resyncBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  resyncBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  wipeRow: {
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 62,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  version: { textAlign: 'center', fontSize: 11, marginTop: 18 },
  modalShade: { flex: 1, justifyContent: 'flex-end' },
  modal: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    gap: 12,
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  passInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 13.5,
  },
  backupInput: {
    height: 120,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingTop: 12,
    textAlignVertical: 'top',
    fontSize: 12,
  },
  backupOutput: {
    height: 105,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 11,
  },
  modalAction: {
    minHeight: 46,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalActionText: { fontSize: 13.5, fontWeight: '700' },
  result: { fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 2 },
});
