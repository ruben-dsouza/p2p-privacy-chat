import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { Feather, MaterialCommunityIcons } from '@/components/AppIcons';
import { FONT_OPTIONS, THEME_OPTIONS, ThemeMode } from '@/constants/colors';
import { useColors, useSafeInsets, useThemeSettings } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';
import {
  decryptIdentityBackup,
  encryptIdentityBackup,
  resolveIdentityUsername,
} from '@/lib/crypto';
import { makeInvite } from '@/lib/encoding';
import { playNotificationChime } from '@/lib/notifications';

type SettingsSection =
  | 'hub'
  | 'profile'
  | 'appearance'
  | 'privacy'
  | 'notifications'
  | 'backup'
  | 'network';

type BackupMode = 'export' | 'import' | null;

const AVATAR_SWATCHES = [
  { id: 'accent', label: 'Theme', bg: null },
  { id: 'lime', label: 'Lime', bg: '#65A30D' },
  { id: 'terracotta', label: 'Terracotta', bg: '#9E5B45' },
  { id: 'indigo', label: 'Indigo', bg: '#525B88' },
  { id: 'olive', label: 'Olive', bg: '#5F6F52' },
  { id: 'aubergine', label: 'Aubergine', bg: '#764B60' },
];

function keyShortTag(signPublic: string): string {
  const clean = signPublic.toLowerCase().replace(/[^a-z0-9]/g, '');
  return (clean.slice(0, 4) || 'node').padEnd(4, '0');
}

export default function ProfileSettingsScreen() {
  const colors = useColors();
  const { themeId, themeMode, fontId, fontFamily, setThemeId, setThemeMode, setFontId } =
    useThemeSettings();
  const insets = useSafeInsets();
  const {
    identity,
    contacts,
    messages,
    connectionStatus,
    nodeStatus,
    reconnecting,
    preferences,
    notificationPermission,
    updatePreferences,
    requestNotifications,
    reconnectAll,
    updateProfile,
    restoreIdentity,
    wipe,
  } = useMessenger();

  const [section, setSection] = useState<SettingsSection>('hub');
  const [searchQuery, setSearchQuery] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  const [backupMode, setBackupMode] = useState<BackupMode>(null);
  const [passphrase, setPassphrase] = useState('');
  const [backupText, setBackupText] = useState('');
  const [resultText, setResultText] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const [nameDraft, setNameDraft] = useState('');
  const [usernameDraft, setUsernameDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const myUsername = identity ? resolveIdentityUsername(identity) : '';
  const myTag = identity ? keyShortTag(identity.signPublic) : 'node';
  const connectedCount = contacts.filter(
    (c) => connectionStatus[c.id] === 'connected',
  ).length;

  const inviteCode = useMemo(() => {
    if (!identity) return '';
    return makeInvite(identity);
  }, [identity, myUsername]);

  const selectedAvatarBg =
    !identity?.avatarColorId || identity.avatarColorId === 'accent'
      ? colors.primary
      : AVATAR_SWATCHES.find((s) => s.id === identity.avatarColorId)?.bg ??
        colors.primary;

  const userInitials = (identity?.displayName || 'ME')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const activeThemeObj =
    THEME_OPTIONS.find((t) => t.id === themeId) ?? THEME_OPTIONS[0];
  const activeFontObj =
    FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];

  const fStyle = fontFamily ? { fontFamily } : undefined;

  const flashSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const openProfileSubpage = () => {
    if (identity) {
      setNameDraft(identity.displayName);
      setUsernameDraft(myUsername);
    }
    setSection('profile');
  };

  const handlePickPhoto = () => {
    if (typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.style.display = 'none';
      document.body.appendChild(input);
      input.onchange = () => {
        const file = input.files?.[0];
        document.body.removeChild(input);
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            void updateProfile({ avatarPhoto: reader.result }).then(flashSaved);
          }
        };
        reader.readAsDataURL(file);
      };
      input.click();
    }
  };

  const handleSaveProfile = async () => {
    try {
      await updateProfile({
        displayName: nameDraft,
        username: usernameDraft,
      });
      flashSaved();
      setSection('hub');
    } catch (e) {
      Alert.alert(
        'Invalid profile details',
        e instanceof Error ? e.message : 'Please check your name and @username.',
      );
    }
  };

  const copyText = async (value: string, label: string) => {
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
        'Encrypted backup ready. Store it somewhere safe; it cannot be opened without your passphrase.',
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
      'This permanently removes your identity keys, contacts, chat history, and queued messages from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe device',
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
          'Allow notification permission in your browser or Android App Info settings.',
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

  const hubCategories = useMemo(
    () => [
      {
        id: 'appearance' as SettingsSection,
        icon: 'sliders' as const,
        title: 'Appearance',
        subtitle: `${themeMode.toUpperCase()} · ${activeThemeObj.name} · ${activeFontObj.name}`,
        keywords: 'theme color palette lime dark dim oled font system mono geist archivo',
      },
      {
        id: 'privacy' as SettingsSection,
        icon: 'lock' as const,
        title: 'Privacy & Keys',
        subtitle: `@${myUsername} #${myTag} · ${preferences.publicDirectoryEnabled ? 'Listed' : 'Unlisted'}`,
        keywords: 'privacy directory incognito read receipts typing fingerprint handle duplicate',
      },
      {
        id: 'notifications' as SettingsSection,
        icon: 'bell' as const,
        title: 'Notifications',
        subtitle: preferences.notificationsEnabled ? 'Alerts & chimes on' : 'Muted',
        keywords: 'notifications sound chime alerts banner',
      },
      {
        id: 'backup' as SettingsSection,
        icon: 'shield' as const,
        title: 'Identity & Backup',
        subtitle: 'Ed25519 keys · Encrypted JSON export',
        keywords: 'backup export import restore passphrase keys wipe',
      },
      {
        id: 'network' as SettingsSection,
        icon: 'radio' as const,
        title: 'Relays & Storage',
        subtitle: `${connectedCount}/${contacts.length} peers · ${messages.length} local msgs`,
        keywords: 'relays nostr webrtc reconnect storage',
      },
    ],
    [
      themeMode,
      activeThemeObj.name,
      activeFontObj.name,
      myUsername,
      myTag,
      preferences.publicDirectoryEnabled,
      preferences.notificationsEnabled,
      connectedCount,
      contacts.length,
      messages.length,
    ],
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return hubCategories;
    return hubCategories.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.includes(q),
    );
  }, [hubCategories, searchQuery]);

  const sectionTitleMap: Record<SettingsSection, string> = {
    hub: 'Settings',
    profile: 'Profile',
    appearance: 'Appearance',
    privacy: 'Privacy & Keys',
    notifications: 'Notifications',
    backup: 'Identity & Backup',
    network: 'Relays & Storage',
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Compact Sticky Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 6,
            backgroundColor: colors.panel,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerRow}>
          {section !== 'hub' ? (
            <Pressable
              onPress={() => setSection('hub')}
              style={[styles.backBtn, { backgroundColor: colors.secondary }]}
            >
              <Feather name="chevron-left" size={18} color={colors.foreground} />
              <Text style={[styles.backText, { color: colors.foreground }, fStyle]}>
                Settings
              </Text>
            </Pressable>
          ) : null}
          <Text
            style={[
              styles.headerTitle,
              { color: colors.foreground },
              fStyle,
            ]}
          >
            {sectionTitleMap[section]}
          </Text>
        </View>

        {savedNotice ? (
          <View style={[styles.savedBadge, { backgroundColor: colors.accent }]}>
            <Feather name="check" size={12} color={colors.accentForeground} />
            <Text style={[styles.savedText, { color: colors.accentForeground }, fStyle]}>
              Saved
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => setQrOpen(true)}
            style={[styles.qrHeaderBtn, { backgroundColor: colors.accent }]}
          >
            <MaterialCommunityIcons
              name="qrcode"
              size={17}
              color={colors.accentForeground}
            />
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: insets.bottom + 94,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {section === 'hub' ? (
          <>
            {/* Compact Search Bar */}
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Feather name="search" size={14} color={colors.mutedForeground} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search settings..."
                placeholderTextColor={colors.mutedForeground}
                style={[styles.searchInput, { color: colors.foreground }, fStyle]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <Feather name="x" size={14} color={colors.mutedForeground} />
                </Pressable>
              ) : null}
            </View>

            {/* WhatsApp-style Profile Hero Card */}
            {identity ? (
              <Pressable
                onPress={openProfileSubpage}
                style={[
                  styles.profileHero,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                {identity.avatarPhoto ? (
                  <Image
                    source={{ uri: identity.avatarPhoto }}
                    style={styles.heroAvatarImg}
                  />
                ) : (
                  <View style={[styles.heroAvatar, { backgroundColor: selectedAvatarBg }]}>
                    <Text
                      style={[
                        styles.heroAvatarText,
                        { color: colors.primaryForeground },
                        fStyle,
                      ]}
                    >
                      {userInitials}
                    </Text>
                  </View>
                )}

                <View style={styles.heroMeta}>
                  <Text
                    numberOfLines={1}
                    style={[styles.heroName, { color: colors.foreground }, fStyle]}
                  >
                    {identity.displayName}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.heroHandle, { color: colors.primary }, fStyle]}
                  >
                    @{myUsername} #{myTag}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.heroSub, { color: colors.mutedForeground }, fStyle]}
                  >
                    Tap to edit photo, display name & handle
                  </Text>
                </View>

                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    setQrOpen(true);
                  }}
                  style={[styles.heroQrPill, { backgroundColor: colors.accent }]}
                >
                  <MaterialCommunityIcons
                    name="qrcode"
                    size={18}
                    color={colors.accentForeground}
                  />
                </Pressable>
              </Pressable>
            ) : null}

            {/* Hierarchical Settings Rows */}
            <View
              style={[
                styles.groupCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {filteredCategories.map((item, idx) => (
                <React.Fragment key={item.id}>
                  {idx > 0 ? (
                    <View
                      style={[
                        styles.rowDivider,
                        { backgroundColor: colors.border },
                      ]}
                    />
                  ) : null}
                  <Pressable
                    onPress={() => setSection(item.id)}
                    style={({ pressed }) => [
                      styles.hubRow,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: colors.accent }]}>
                      <Feather
                        name={item.icon}
                        size={16}
                        color={colors.accentForeground}
                      />
                    </View>
                    <View style={styles.rowCopy}>
                      <Text
                        style={[styles.rowTitle, { color: colors.foreground }, fStyle]}
                      >
                        {item.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.rowSub,
                          { color: colors.mutedForeground },
                          fStyle,
                        ]}
                      >
                        {item.subtitle}
                      </Text>
                    </View>
                    <Feather
                      name="chevron-right"
                      size={16}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                </React.Fragment>
              ))}
            </View>
          </>
        ) : null}

        {/* PROFILE SUB-PAGE */}
        {section === 'profile' && identity ? (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.profileEditTop}>
              <Pressable onPress={handlePickPhoto} style={styles.avatarEditWrap}>
                {identity.avatarPhoto ? (
                  <Image
                    source={{ uri: identity.avatarPhoto }}
                    style={styles.heroAvatarImg}
                  />
                ) : (
                  <View style={[styles.heroAvatar, { backgroundColor: selectedAvatarBg }]}>
                    <Text
                      style={[
                        styles.heroAvatarText,
                        { color: colors.primaryForeground },
                        fStyle,
                      ]}
                    >
                      {userInitials}
                    </Text>
                  </View>
                )}
                <View
                  style={[
                    styles.camBadge,
                    { backgroundColor: colors.primary, borderColor: colors.card },
                  ]}
                >
                  <Feather name="camera" size={11} color={colors.primaryForeground} />
                </View>
              </Pressable>

              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pressable
                    onPress={handlePickPhoto}
                    style={[styles.miniBtn, { backgroundColor: colors.secondary }]}
                  >
                    <Text style={[styles.miniBtnText, { color: colors.foreground }, fStyle]}>
                      {identity.avatarPhoto ? 'Change photo' : 'Upload photo'}
                    </Text>
                  </Pressable>
                  {identity.avatarPhoto ? (
                    <Pressable
                      onPress={() =>
                        void updateProfile({ avatarPhoto: null }).then(flashSaved)
                      }
                      style={[
                        styles.miniBtn,
                        { backgroundColor: 'rgba(184, 84, 80, 0.14)' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniBtnText,
                          { color: colors.destructive },
                          fStyle,
                        ]}
                      >
                        Remove
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {!identity.avatarPhoto ? (
                  <View style={styles.swatchRow}>
                    {AVATAR_SWATCHES.map((sw) => {
                      const active =
                        (identity.avatarColorId ?? 'accent') === sw.id;
                      const fill = sw.bg ?? colors.primary;
                      return (
                        <Pressable
                          key={sw.id}
                          onPress={() =>
                            void updateProfile({ avatarColorId: sw.id }).then(
                              flashSaved,
                            )
                          }
                          style={[
                            styles.avatarSwatch,
                            {
                              backgroundColor: fill,
                              borderColor: active ? colors.foreground : 'transparent',
                              borderWidth: active ? 2 : 0,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
              DISPLAY NAME
            </Text>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Display name"
              placeholderTextColor={colors.mutedForeground}
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
                fStyle,
              ]}
            />

            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
              PUBLIC @USERNAME
            </Text>
            <TextInput
              value={usernameDraft}
              onChangeText={setUsernameDraft}
              placeholder="your.username"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
                fStyle,
              ]}
            />

            <Pressable
              onPress={() => void handleSaveProfile()}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: colors.primaryForeground },
                  fStyle,
                ]}
              >
                Save profile
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* COMPACT APPEARANCE STUDIO */}
        {section === 'appearance' ? (
          <>
            {/* Surface Mode (Light / Dim / OLED) */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
                SURFACE MODE
              </Text>
              <View
                style={[
                  styles.segmentBar,
                  { backgroundColor: colors.input, borderColor: colors.border },
                ]}
              >
                {(['light', 'dim', 'oled'] as ThemeMode[]).map((m) => {
                  const active = themeMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setThemeMode(m)}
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
                          fStyle,
                        ]}
                      >
                        {m === 'oled' ? 'OLED' : m === 'dim' ? 'Dim' : 'Light'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* 9-Palette Compact Swatch Grid (Lime Green + 8 Subdued Themes) */}
              <View style={styles.paletteHeader}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
                  ACCENT PALETTE
                </Text>
                <Text style={[styles.activePaletteName, { color: colors.primary }, fStyle]}>
                  {activeThemeObj.name}
                </Text>
              </View>

              <View style={styles.paletteGrid}>
                {THEME_OPTIONS.map((t) => {
                  const active = themeId === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => setThemeId(t.id)}
                      style={[
                        styles.palettePill,
                        {
                          backgroundColor: active ? colors.accent : colors.input,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[styles.paletteDot, { backgroundColor: t.swatch }]}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.palettePillText,
                          {
                            color: colors.foreground,
                            fontWeight: active ? '700' : '500',
                          },
                          fStyle,
                        ]}
                      >
                        {t.name.replace('Smoked ', '').replace('Muted ', '').replace('Faded ', '').replace('Roasted ', '')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4 Font Styles (System Sans, Mono, Geist, Archivo Narrow) */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
                FONT STYLE
              </Text>
              <View style={styles.fontGrid}>
                {FONT_OPTIONS.map((f) => {
                  const active = fontId === f.id;
                  const sampleFamily =
                    typeof window !== 'undefined' ? f.webFamily : f.nativeFamily;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setFontId(f.id)}
                      style={[
                        styles.fontCard,
                        {
                          backgroundColor: active ? colors.accent : colors.input,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.fontCardTop}>
                        <Text
                          style={[
                            styles.fontCardTitle,
                            { color: colors.foreground },
                            sampleFamily ? { fontFamily: sampleFamily } : undefined,
                          ]}
                        >
                          {f.name}
                        </Text>
                        {active ? (
                          <Feather name="check" size={13} color={colors.primary} />
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.fontCardSample,
                          { color: colors.mutedForeground },
                          sampleFamily ? { fontFamily: sampleFamily } : undefined,
                        ]}
                      >
                        @{myUsername || 'alex.mercer'} #{myTag}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Live P2P Chat Preview */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
                LIVE THREAD PREVIEW
              </Text>
              <View
                style={[
                  styles.bubbleIn,
                  { backgroundColor: colors.secondary },
                ]}
              >
                <Text style={[styles.bubbleText, { color: colors.foreground }, fStyle]}>
                  Safety fingerprint verified. Direct channel active.
                </Text>
                <Text style={[styles.bubbleTime, { color: colors.mutedForeground }, fStyle]}>
                  03:41
                </Text>
              </View>
              <View
                style={[
                  styles.bubbleOut,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.bubbleText,
                    { color: colors.primaryForeground },
                    fStyle,
                  ]}
                >
                  Looks crisp in {activeThemeObj.name} + {activeFontObj.name}.
                </Text>
                <Text
                  style={[
                    styles.bubbleTime,
                    { color: colors.primaryForeground, opacity: 0.78 },
                    fStyle,
                  ]}
                >
                  03:41 · Read
                </Text>
              </View>
            </View>
          </>
        ) : null}

        {/* PRIVACY & KEYS SUB-PAGE */}
        {section === 'privacy' ? (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
                  Public @username directory
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
                  Publish signed public key so peers find @{myUsername}
                </Text>
              </View>
              <Switch
                value={preferences.publicDirectoryEnabled}
                onValueChange={(v) =>
                  void updatePreferences({ publicDirectoryEnabled: v })
                }
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            <View style={[styles.rowDivider, { backgroundColor: colors.border, marginLeft: 0 }]} />

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
                  Incognito knock mode
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
                  Hide real handle during initial contact requests
                </Text>
              </View>
              <Switch
                value={preferences.incognitoMode}
                onValueChange={(v) =>
                  void updatePreferences({ incognitoMode: v })
                }
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            <View style={[styles.rowDivider, { backgroundColor: colors.border, marginLeft: 0 }]} />

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
                  Read receipts
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
                  Send encrypted read acknowledgments
                </Text>
              </View>
              <Switch
                value={preferences.readReceiptsEnabled}
                onValueChange={(v) =>
                  void updatePreferences({ readReceiptsEnabled: v })
                }
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            <View style={[styles.rowDivider, { backgroundColor: colors.border, marginLeft: 0 }]} />

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
                  Typing indicators
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
                  Show live typing state over direct WebRTC
                </Text>
              </View>
              <Switch
                value={preferences.typingIndicatorsEnabled}
                onValueChange={(v) =>
                  void updatePreferences({ typingIndicatorsEnabled: v })
                }
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            {identity ? (
              <Pressable
                onPress={() => void copyText(identity.signPublic, 'key')}
                style={[
                  styles.keyBox,
                  { backgroundColor: colors.input, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }, fStyle]}>
                  ED25519 PUBLIC KEY · #{myTag} ({copied === 'key' ? 'COPIED' : 'TAP TO COPY'})
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.keyVal, { color: colors.foreground }, fStyle]}
                >
                  {identity.signPublic}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* NOTIFICATIONS SUB-PAGE */}
        {section === 'notifications' ? (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
                  Message & call alerts
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
                  Status: {notificationPermission}
                </Text>
              </View>
              <Switch
                value={preferences.notificationsEnabled}
                onValueChange={(v) => void handleToggleNotifications(v)}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            <View style={[styles.rowDivider, { backgroundColor: colors.border, marginLeft: 0 }]} />

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
                  In-app chimes
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
                  Synthesized local tone for incoming packets
                </Text>
              </View>
              <Switch
                value={preferences.soundEnabled}
                onValueChange={(v) => void handleToggleSound(v)}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            <Pressable
              onPress={() => playNotificationChime('message')}
              style={[styles.secondaryBtn, { backgroundColor: colors.secondary }]}
            >
              <Feather name="volume-2" size={14} color={colors.primary} />
              <Text style={[styles.secondaryBtnText, { color: colors.foreground }, fStyle]}>
                Play test chime
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* IDENTITY & BACKUP SUB-PAGE */}
        {section === 'backup' ? (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
              Your private keys never leave this device. Export a passphrase-encrypted JSON bundle to move devices.
            </Text>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={() => openBackup('export')}
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primary }]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: colors.primaryForeground },
                    fStyle,
                  ]}
                >
                  Export backup
                </Text>
              </Pressable>
              <Pressable
                onPress={() => openBackup('import')}
                style={[styles.secondaryBtn, { flex: 1, backgroundColor: colors.secondary }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.foreground }, fStyle]}>
                  Restore backup
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={confirmWipe}
              style={[
                styles.secondaryBtn,
                { backgroundColor: 'rgba(184, 84, 80, 0.12)', marginTop: 6 },
              ]}
            >
              <Feather name="trash-2" size={14} color={colors.destructive} />
              <Text
                style={[
                  styles.secondaryBtnText,
                  { color: colors.destructive },
                  fStyle,
                ]}
              >
                Wipe local device data
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* RELAYS & STORAGE SUB-PAGE */}
        {section === 'network' ? (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
              Node status: {nodeStatus.toUpperCase()}
            </Text>
            <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
              {connectedCount} of {contacts.length} peers directly connected · {messages.length} local messages stored in IndexedDB.
            </Text>
            <Pressable
              onPress={() => void reconnectAll()}
              disabled={reconnecting}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              {reconnecting ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: colors.primaryForeground },
                    fStyle,
                  ]}
                >
                  Reconnect relays & peers
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {/* QR Invite Modal */}
      <Modal
        visible={qrOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setQrOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
              Direct Invite QR
            </Text>
            <Text style={[styles.rowSub, { color: colors.mutedForeground }, fStyle]}>
              @{myUsername} #{myTag}
            </Text>
            {inviteCode ? (
              <View style={styles.qrWrap}>
                <QRCode value={inviteCode} size={180} />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
              <Pressable
                onPress={() => void copyText(inviteCode, 'invite')}
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primary }]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: colors.primaryForeground },
                    fStyle,
                  ]}
                >
                  {copied === 'invite' ? 'Copied invite' : 'Copy invite'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setQrOpen(false)}
                style={[styles.secondaryBtn, { backgroundColor: colors.secondary }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.foreground }, fStyle]}>
                  Close
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Encrypted Backup Modal */}
      <Modal
        visible={backupMode !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setBackupMode(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.rowTitle, { color: colors.foreground }, fStyle]}>
              {backupMode === 'export' ? 'Export encrypted backup' : 'Restore encrypted backup'}
            </Text>
            <TextInput
              value={passphrase}
              onChangeText={setPassphrase}
              placeholder="Backup passphrase"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              style={[
                styles.input,
                {
                  width: '100%',
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
                fStyle,
              ]}
            />
            <TextInput
              value={backupText}
              onChangeText={setBackupText}
              placeholder={
                backupMode === 'export'
                  ? 'Encrypted JSON will appear here'
                  : 'Paste backup JSON here'
              }
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[
                styles.input,
                {
                  width: '100%',
                  minHeight: 96,
                  textAlignVertical: 'top',
                  paddingTop: 10,
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
                fStyle,
              ]}
            />
            {resultText ? (
              <Text style={[styles.rowSub, { color: colors.primary }, fStyle]}>
                {resultText}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
              <Pressable
                onPress={() =>
                  void (backupMode === 'export' ? createBackup() : importBackup())
                }
                disabled={busy}
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primary }]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: colors.primaryForeground },
                    fStyle,
                  ]}
                >
                  {busy
                    ? 'Working…'
                    : backupMode === 'export'
                    ? 'Encrypt'
                    : 'Restore'}
                </Text>
              </Pressable>
              {backupText && backupMode === 'export' ? (
                <Pressable
                  onPress={() => void copyText(backupText, 'backup')}
                  style={[styles.secondaryBtn, { backgroundColor: colors.secondary }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.foreground }, fStyle]}>
                    {copied === 'backup' ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setBackupMode(null)}
                style={[styles.secondaryBtn, { backgroundColor: colors.secondary }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.foreground }, fStyle]}>
                  Close
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
  },
  backText: { fontSize: 12.5, fontWeight: '700' },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  qrHeaderBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  savedText: { fontSize: 11.5, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 11,
    minHeight: 40,
  },
  searchInput: { flex: 1, fontSize: 13.5, paddingVertical: 6 },
  profileHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
  },
  heroAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAvatarImg: { width: 50, height: 50, borderRadius: 25 },
  heroAvatarText: { fontSize: 17, fontWeight: '800' },
  heroMeta: { flex: 1 },
  heroName: { fontSize: 16, fontWeight: '700' },
  heroHandle: { fontSize: 12.5, fontWeight: '700', marginTop: 1 },
  heroSub: { fontSize: 11.5, marginTop: 2 },
  heroQrPill: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCard: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowSub: { fontSize: 12, marginTop: 1 },
  rowDivider: { height: 1, marginLeft: 58 },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 11,
  },
  profileEditTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarEditWrap: { position: 'relative' },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9 },
  miniBtnText: { fontSize: 12, fontWeight: '700' },
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  avatarSwatch: { width: 20, height: 20, borderRadius: 10 },
  fieldLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '800' },
  secondaryBtn: {
    minHeight: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700' },
  segmentBar: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentText: { fontSize: 12.5, fontWeight: '700' },
  paletteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  activePaletteName: { fontSize: 12, fontWeight: '700' },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  palettePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  paletteDot: { width: 10, height: 10, borderRadius: 5 },
  palettePillText: { fontSize: 11.5 },
  fontGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fontCard: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  fontCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fontCardTitle: { fontSize: 13, fontWeight: '700' },
  fontCardSample: { fontSize: 11 },
  bubbleIn: {
    alignSelf: 'flex-start',
    maxWidth: '84%',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  bubbleOut: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  bubbleText: { fontSize: 13, lineHeight: 18 },
  bubbleTime: { fontSize: 10, marginTop: 3, alignSelf: 'flex-end' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  keyBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  keyVal: { fontSize: 11.5 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    gap: 12,
  },
  qrWrap: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
  },
});
