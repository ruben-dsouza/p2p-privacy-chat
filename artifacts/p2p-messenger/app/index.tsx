import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@/components/AppIcons';
import { THEME_OPTIONS } from '@/constants/colors';
import { useColors, useThemeSettings } from '@/hooks/useColors';
import { decryptIdentityBackup, normalizeUsername } from '@/lib/crypto';
import { useMessenger } from '@/context/MessengerContext';

const AVATAR_SWATCHES = [
  { id: 'accent', bg: null },
  { id: 'terracotta', bg: '#9E5B45' },
  { id: 'indigo', bg: '#525B88' },
  { id: 'olive', bg: '#5F6F52' },
  { id: 'aubergine', bg: '#764B60' },
  { id: 'pewter', bg: '#456D6E' },
];

type PermissionKey = 'notifications' | 'microphone' | 'camera' | 'keepalive';

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { themeId, themeMode, setThemeId, setThemeMode } = useThemeSettings();
  const {
    ready,
    identity,
    createIdentity,
    updateProfile,
    restoreIdentity,
    requestNotifications,
    updatePreferences,
    storageError,
  } = useMessenger();

  const [step, setStep] = useState<'identity' | 'permissions'>('identity');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarColorId, setAvatarColorId] = useState('accent');
  const [avatarPhoto, setAvatarPhoto] = useState<string | null>(null);
  const [backupText, setBackupText] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [grantedPerms, setGrantedPerms] = useState<Record<PermissionKey, boolean>>({
    notifications: false,
    microphone: false,
    camera: false,
    keepalive: true,
  });

  useEffect(() => {
    if (ready && identity && step === 'identity' && !busy) {
      router.replace('/(tabs)');
    }
  }, [ready, identity, step, busy]);

  const previewHandle = useMemo(() => {
    if (username.trim()) return normalizeUsername(username);
    if (name.trim()) return normalizeUsername(name.trim().replace(/\s+/g, '.'));
    return 'alex.mercer';
  }, [name, username]);

  const previewTag = useMemo(() => {
    const seed = (name + username || 'node7c41').toLowerCase();
    let hash = 0x7c41;
    for (let i = 0; i < seed.length; i++) {
      hash = ((hash << 5) - hash + seed.charCodeAt(i)) & 0xffff;
    }
    return hash.toString(16).padStart(4, '0');
  }, [name, username]);

  const selectedAvatarBg = useMemo(() => {
    const found = AVATAR_SWATCHES.find((s) => s.id === avatarColorId);
    return found?.bg ?? colors.primary;
  }, [avatarColorId, colors.primary]);

  const initials = useMemo(() => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'AM';
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }, [name]);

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
            setAvatarPhoto(reader.result);
          }
        };
        reader.readAsDataURL(file);
      };
      input.click();
    }
  };

  const handleCreateAndContinue = async () => {
    if (name.trim().length < 2) {
      setError('Choose a display name with at least two characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createIdentity(name.trim(), username.trim() || undefined);
      await updateProfile({
        avatarColorId,
        avatarPhoto: avatarPhoto ?? undefined,
      });
      setStep('permissions');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Identity could not be created.');
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async () => {
    if (!backupText.trim() || !passphrase) {
      setError('Add the encrypted backup and its passphrase.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const restored = await decryptIdentityBackup(backupText, passphrase);
      await restoreIdentity(restored);
      setStep('permissions');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The backup could not be restored.');
    } finally {
      setBusy(false);
    }
  };

  const requestSinglePermission = async (key: PermissionKey) => {
    if (key === 'notifications') {
      const ok = await requestNotifications();
      await updatePreferences({ notificationsEnabled: ok });
      setGrantedPerms((prev) => ({ ...prev, notifications: ok }));
      return;
    }
    if (key === 'microphone' || key === 'camera') {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(
            key === 'microphone' ? { audio: true } : { video: true },
          );
          stream.getTracks().forEach((t) => t.stop());
          setGrantedPerms((prev) => ({ ...prev, [key]: true }));
        } catch {
          setGrantedPerms((prev) => ({ ...prev, [key]: false }));
        }
      } else {
        setGrantedPerms((prev) => ({ ...prev, [key]: true }));
      }
      return;
    }
    setGrantedPerms((prev) => ({ ...prev, keepalive: !prev.keepalive }));
  };

  const finishSetup = () => {
    router.replace('/(tabs)');
  };

  if (!ready || (identity && step === 'identity' && !busy)) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      style={[styles.flex, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'web' ? 40 : 24) + 12,
            paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 32 : 24) + 20,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar: Brand + Quick Theme/Mode Switcher */}
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <Image
              source={require('@/assets/images/icon.png')}
              style={styles.logo}
              accessibilityLabel="P2P Messenger"
            />
            <View>
              <Text style={[styles.wordmark, { color: colors.foreground }]}>P2P</Text>
              <Text style={[styles.wordmarkSub, { color: colors.primary }]}>
                STEP {step === 'identity' ? '1 OF 2' : '2 OF 2'}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => setThemeMode(themeMode === 'light' ? 'dim' : themeMode === 'dim' ? 'oled' : 'light')}
            style={[
              styles.modePill,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Feather
              name={themeMode === 'light' ? 'moon' : 'sun'}
              size={14}
              color={colors.primary}
            />
            <Text style={[styles.modePillText, { color: colors.foreground }]}>
              {themeMode === 'light' ? 'Dim' : themeMode === 'dim' ? 'OLED' : 'Light'}
            </Text>
          </Pressable>
        </View>

        {/* Subdued Palette Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.paletteStrip}
        >
          {THEME_OPTIONS.map((t) => {
            const active = themeId === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setThemeId(t.id)}
                style={[
                  styles.paletteChip,
                  {
                    backgroundColor: active ? colors.accent : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={[styles.paletteDot, { backgroundColor: t.swatch }]} />
                <Text
                  style={[
                    styles.paletteLabel,
                    { color: colors.foreground, fontWeight: active ? '700' : '500' },
                  ]}
                >
                  {t.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {step === 'identity' ? (
          <>
            <Text style={[styles.headline, { color: colors.foreground }]}>
              Your messages.{'\n'}Your keys. Your device.
            </Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              No phone number or central server. Mint an on-device cryptographic identity and connect directly with peers.
            </Text>

            {!importOpen ? (
              <View style={styles.form}>
                {/* Live Identity Preview Card */}
                <View
                  style={[
                    styles.previewCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Pressable onPress={handlePickPhoto} style={styles.avatarWrap}>
                    {avatarPhoto ? (
                      <Image source={{ uri: avatarPhoto }} style={styles.avatarPhoto} />
                    ) : (
                      <View style={[styles.avatar, { backgroundColor: selectedAvatarBg }]}>
                        <Text style={[styles.avatarText, { color: colors.primaryForeground }]}>
                          {initials}
                        </Text>
                      </View>
                    )}
                    <View
                      style={[
                        styles.cameraBadge,
                        { backgroundColor: colors.primary, borderColor: colors.card },
                      ]}
                    >
                      <Feather name="camera" size={11} color={colors.primaryForeground} />
                    </View>
                  </Pressable>

                  <View style={styles.previewMeta}>
                    <Text numberOfLines={1} style={[styles.previewName, { color: colors.foreground }]}>
                      {name.trim() || 'Alex Mercer'}
                    </Text>
                    <Text numberOfLines={1} style={[styles.previewHandle, { color: colors.primary }]}>
                      @{previewHandle} #{previewTag}
                    </Text>
                    <Text style={[styles.previewSub, { color: colors.mutedForeground }]}>
                      Ed25519 + X25519 · Local keypair
                    </Text>
                  </View>
                </View>

                {/* Avatar Swatches */}
                <View style={styles.swatchBar}>
                  <Text style={[styles.label, { color: colors.mutedForeground }]}>AVATAR TONE</Text>
                  <View style={styles.swatchRow}>
                    {AVATAR_SWATCHES.map((sw) => {
                      const active = avatarColorId === sw.id && !avatarPhoto;
                      const fill = sw.bg ?? colors.primary;
                      return (
                        <Pressable
                          key={sw.id}
                          onPress={() => {
                            setAvatarPhoto(null);
                            setAvatarColorId(sw.id);
                          }}
                          style={[
                            styles.swatch,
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
                </View>

                <Text style={[styles.label, { color: colors.mutedForeground }]}>DISPLAY NAME</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Alex Mercer"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                  maxLength={48}
                  style={[
                    styles.input,
                    { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                />

                <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 4 }]}>
                  @USERNAME (OPTIONAL)
                </Text>
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  placeholder="e.g. alex.mercer (auto-generated if blank)"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={24}
                  style={[
                    styles.input,
                    { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleCreateAndContinue()}
                />

                <Pressable
                  onPress={() => void handleCreateAndContinue()}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: colors.primary, opacity: busy || pressed ? 0.78 : 1 },
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.primaryForeground} />
                  ) : (
                    <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>
                      Continue to Permissions
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => {
                    setImportOpen(true);
                    setError(null);
                  }}
                  style={styles.textAction}
                >
                  <Text style={[styles.actionText, { color: colors.primary }]}>
                    Restore an encrypted backup
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.form}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>ENCRYPTED BACKUP</Text>
                <TextInput
                  value={backupText}
                  onChangeText={setBackupText}
                  placeholder="Paste encrypted backup JSON"
                  placeholderTextColor={colors.mutedForeground}
                  multiline
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    styles.backupField,
                    { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                />
                <TextInput
                  value={passphrase}
                  onChangeText={setPassphrase}
                  placeholder="Backup passphrase"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry
                  style={[
                    styles.input,
                    { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                />
                <Pressable
                  onPress={() => void importBackup()}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: colors.primary, opacity: busy || pressed ? 0.78 : 1 },
                  ]}
                >
                  <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>
                    {busy ? 'Restoring…' : 'Restore & Continue'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setImportOpen(false);
                    setError(null);
                  }}
                  style={styles.textAction}
                >
                  <Text style={[styles.actionText, { color: colors.primary }]}>
                    Back to new identity
                  </Text>
                </Pressable>
              </View>
            )}
          </>
        ) : (
          /* Step 2: Pre-Prompt Permissions Page */
          <View style={styles.form}>
            <Text style={[styles.headline, { color: colors.foreground }]}>
              Device capabilities.{'\n'}Your choice.
            </Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              Review what P2P Messenger uses on your phone. Nothing is ever uploaded to a cloud server—you can change these anytime.
            </Text>

            {[
              {
                key: 'notifications' as PermissionKey,
                icon: 'bell' as const,
                title: 'Encrypted Message Alerts',
                desc: 'Get notified when direct peers send messages or incoming voice/video calls.',
              },
              {
                key: 'microphone' as PermissionKey,
                icon: 'mic' as const,
                title: 'Microphone for Voice & Calls',
                desc: 'Used strictly during live DTLS-SRTP encrypted calls and voice notes.',
              },
              {
                key: 'camera' as PermissionKey,
                icon: 'video' as const,
                title: 'Camera & QR Key Verification',
                desc: 'Needed for peer-to-peer video calls and scanning contact invite QR codes.',
              },
              {
                key: 'keepalive' as PermissionKey,
                icon: 'shield' as const,
                title: 'Direct Relay Keepalive',
                desc: 'Keeps Nostr signaling sockets lightweight so offline messages deliver faster.',
              },
            ].map((item) => {
              const allowed = grantedPerms[item.key];
              return (
                <View
                  key={item.key}
                  style={[
                    styles.permCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.permIcon, { backgroundColor: colors.accent }]}>
                    <Feather name={item.icon} size={17} color={colors.accentForeground} />
                  </View>
                  <View style={styles.permCopy}>
                    <Text style={[styles.permTitle, { color: colors.foreground }]}>{item.title}</Text>
                    <Text style={[styles.permDesc, { color: colors.mutedForeground }]}>{item.desc}</Text>
                  </View>
                  <Pressable
                    onPress={() => void requestSinglePermission(item.key)}
                    style={[
                      styles.permBtn,
                      {
                        backgroundColor: allowed ? colors.accent : colors.primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.permBtnText,
                        { color: allowed ? colors.accentForeground : colors.primaryForeground },
                      ]}
                    >
                      {allowed ? 'Allowed' : 'Allow'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            <Pressable
              onPress={finishSetup}
              style={({ pressed }) => [
                styles.primaryButton,
                { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1, marginTop: 10 },
              ]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>
                Enter P2P Messenger
              </Text>
            </Pressable>

            <Pressable onPress={finishSetup} style={styles.textAction}>
              <Text style={[styles.actionText, { color: colors.mutedForeground }]}>
                Skip for now
              </Text>
            </Pressable>
          </View>
        )}

        {(error || storageError) && (
          <Text style={[styles.error, { color: colors.destructive }]}>
            {error ?? storageError}
          </Text>
        )}

        <View style={[styles.privacyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <MaterialCommunityIcons name="shield-lock-outline" size={16} color={colors.primary} />
            <Text style={[styles.privacyTitle, { color: colors.foreground }]}>Zero-server architecture</Text>
          </View>
          <Text style={[styles.privacyCopy, { color: colors.mutedForeground }]}>
            Your private keys never leave this device. Duplicate @usernames are separated by cryptographic key tags (#tag) and safety fingerprints.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 42, height: 42, borderRadius: 13 },
  wordmark: { fontSize: 17, fontWeight: '800', letterSpacing: 1.3 },
  wordmarkSub: { fontSize: 9.5, fontWeight: '800', letterSpacing: 1.8, marginTop: 2 },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  modePillText: { fontSize: 12, fontWeight: '700' },
  paletteStrip: { gap: 8, paddingBottom: 18 },
  paletteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  paletteDot: { width: 10, height: 10, borderRadius: 5 },
  paletteLabel: { fontSize: 11.5 },
  headline: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.9 },
  body: { fontSize: 14, lineHeight: 21, marginTop: 10, marginBottom: 20 },
  form: { gap: 12 },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  avatarWrap: { position: 'relative' },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarPhoto: { width: 52, height: 52, borderRadius: 26 },
  avatarText: { fontSize: 18, fontWeight: '800' },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewMeta: { flex: 1 },
  previewName: { fontSize: 16, fontWeight: '700' },
  previewHandle: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  previewSub: { fontSize: 11, marginTop: 2 },
  swatchBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  swatch: { width: 22, height: 22, borderRadius: 11 },
  label: { fontSize: 10, letterSpacing: 1.6, fontWeight: '800', marginBottom: -3 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 14.5 },
  backupField: { minHeight: 130, paddingTop: 12, textAlignVertical: 'top' },
  primaryButton: { minHeight: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryButtonText: { fontWeight: '800', fontSize: 15 },
  textAction: { alignSelf: 'center', padding: 10 },
  actionText: { fontSize: 13.5, fontWeight: '700' },
  permCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
  },
  permIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  permCopy: { flex: 1 },
  permTitle: { fontSize: 13.5, fontWeight: '700' },
  permDesc: { fontSize: 11.5, lineHeight: 16, marginTop: 2 },
  permBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  permBtnText: { fontSize: 12, fontWeight: '700' },
  error: { marginTop: 12, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  privacyCard: { borderWidth: 1, borderRadius: 16, padding: 15, marginTop: 18 },
  privacyTitle: { fontSize: 13.5, fontWeight: '700' },
  privacyCopy: { fontSize: 12, lineHeight: 18 },
});
