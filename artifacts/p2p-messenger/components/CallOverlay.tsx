import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@/components/AppIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CallMedia from '@/components/CallMedia';
import { useColors } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CallOverlay() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    activeCall,
    callError,
    contacts,
    acceptCall,
    declineCall,
    endCall,
    toggleCallMicrophone,
    toggleCallCamera,
    toggleCallSpeaker,
    flipCallCamera,
    toggleScreenShare,
    clearCallError,
  } = useMessenger();

  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!callError) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert('Call ended: ' + callError);
    } else {
      Alert.alert('Call ended', callError);
    }
    clearCallError();
  }, [callError, clearCallError]);

  useEffect(() => {
    if (!activeCall || activeCall.phase !== 'connected' || !activeCall.connectedAt) {
      setElapsedSec(0);
      return;
    }
    const updateTimer = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeCall.connectedAt!) / 1000)));
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [activeCall?.callId, activeCall?.phase, activeCall?.connectedAt]);

  if (!activeCall) return null;

  const contact = contacts.find((item) => item.id === activeCall.contactId);
  const name = contact?.displayName ?? 'Contact';
  const username = contact?.username ?? 'peer';
  const tag = contact?.signPublic ? contact.signPublic.slice(0, 4).toLowerCase() : '0000';
  const incoming = activeCall.phase === 'incoming';
  const connected = activeCall.phase === 'connected';
  const isVideo = activeCall.mode === 'video';
  const hasRemoteVideo =
    Boolean(activeCall.remoteStream) && activeCall.remoteStream!.getVideoTracks().length > 0;

  const showError = (title: string, error: unknown) => {
    const message = error instanceof Error ? error.message : 'Please try again.';
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleDeclineAndMessage = async () => {
    const targetContactId = activeCall.contactId;
    try {
      await declineCall();
    } catch {
      // Proceed to chat even if peer already hung up
    }
    router.push({ pathname: '/chat/[id]', params: { id: targetContactId } });
  };

  const phaseLabel = incoming
    ? 'RINGING'
    : activeCall.phase === 'outgoing'
      ? 'CALLING…'
      : connected
        ? formatElapsed(elapsedSec)
        : 'CONNECTING…';

  return (
    <View
      style={[
        styles.overlay,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(insets.bottom, 16) + 12,
        },
      ]}
      accessibilityViewIsModal
    >
      {/* Top Konvo Telemetry Card */}
      <View
        style={[
          styles.telemetryCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.telemetryLeft}>
          <View style={styles.nameRow}>
            <Text
              numberOfLines={1}
              style={[
                styles.peerName,
                { color: colors.foreground, fontFamily: colors.fontFamily },
              ]}
            >
              {name}
            </Text>
            <Text
              style={[
                styles.peerTag,
                { color: colors.primary, fontFamily: colors.fontFamily },
              ]}
            >
              #{tag}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <View
              style={[
                styles.liveDot,
                { backgroundColor: connected ? colors.primary : colors.mutedForeground },
              ]}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.metaText,
                { color: colors.mutedForeground, fontFamily: colors.fontFamily },
              ]}
            >
              @{username} · Direct P2P · DTLS-SRTP
            </Text>
          </View>
        </View>

        <View style={styles.telemetryRight}>
          <Text
            style={[
              styles.timerText,
              {
                color: connected ? colors.foreground : colors.primary,
                fontFamily: colors.fontFamily,
              },
            ]}
          >
            {phaseLabel}
          </Text>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: activeCall.screenSharing
                  ? 'rgba(220, 38, 38, 0.16)'
                  : colors.accent,
                borderColor: activeCall.screenSharing ? colors.destructive : colors.primary,
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                {
                  color: activeCall.screenSharing ? colors.destructive : colors.primary,
                  fontFamily: colors.fontFamily,
                },
              ]}
            >
              {activeCall.screenSharing
                ? 'SHARING SCREEN'
                : connected
                  ? 'E2EE LIVE'
                  : 'P2P READY'}
            </Text>
          </View>
        </View>
      </View>

      {/* Framed Center Stage */}
      <View
        style={[
          styles.stageCard,
          {
            backgroundColor: colors.card,
            borderColor: activeCall.screenSharing ? colors.primary : colors.border,
          },
        ]}
      >
        <CallMedia
          call={activeCall}
          backgroundColor={colors.card}
          borderColor={colors.primary}
        />

        {/* Top Stage Chips */}
        {!incoming ? (
          <View style={styles.stageTopBar}>
            <View
              style={[
                styles.stageChip,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
            >
              <Feather
                name={activeCall.screenSharing ? 'monitor' : isVideo ? 'video' : 'phone'}
                size={12}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.stageChipText,
                  { color: colors.foreground, fontFamily: colors.fontFamily },
                ]}
              >
                {activeCall.screenSharing
                  ? 'SCREEN BROADCAST'
                  : isVideo
                    ? 'VIDEO CALL'
                    : 'VOICE CALL'}
              </Text>
            </View>

            {isVideo && connected && !activeCall.screenSharing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Flip camera"
                onPress={() => void flipCallCamera().catch((e) => showError('Camera', e))}
                style={[
                  styles.flipBtn,
                  { backgroundColor: colors.secondary, borderColor: colors.border },
                ]}
              >
                <Feather name="refresh-cw" size={13} color={colors.foreground} />
                <Text
                  style={[
                    styles.flipBtnText,
                    { color: colors.foreground, fontFamily: colors.fontFamily },
                  ]}
                >
                  Flip
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Stage Center Content */}
        {incoming ? (
          <View style={styles.centerContent}>
            <View
              style={[
                styles.incomingBadge,
                {
                  backgroundColor: colors.accent,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Feather
                name={isVideo ? 'video' : 'phone'}
                size={13}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.incomingBadgeText,
                  { color: colors.primary, fontFamily: colors.fontFamily },
                ]}
              >
                {isVideo ? 'INCOMING VIDEO CALL' : 'INCOMING VOICE CALL'}
              </Text>
            </View>

            <View style={styles.avatarWrap}>
              <View
                style={[
                  styles.avatarBox,
                  { backgroundColor: colors.accent, borderColor: colors.primary },
                ]}
              >
                {contact?.avatarPhoto ? (
                  <Image source={{ uri: contact.avatarPhoto }} style={styles.avatarImg} />
                ) : (
                  <Text
                    style={[
                      styles.avatarInitial,
                      { color: colors.accentForeground, fontFamily: colors.fontFamily },
                    ]}
                  >
                    {name.slice(0, 1).toUpperCase()}
                  </Text>
                )}
              </View>
              <View
                style={[
                  styles.callTypeCornerBadge,
                  { backgroundColor: colors.primary, borderColor: colors.card },
                ]}
              >
                <Feather
                  name={isVideo ? 'video' : 'phone'}
                  size={15}
                  color={colors.primaryForeground}
                />
              </View>
            </View>

            <Text
              style={[
                styles.stageTitle,
                { color: colors.foreground, fontFamily: colors.fontFamily },
              ]}
            >
              {name}
            </Text>
            <Text
              style={[
                styles.stageSub,
                { color: colors.mutedForeground, fontFamily: colors.fontFamily },
              ]}
            >
              @{username} · #{tag}
            </Text>
          </View>
        ) : activeCall.screenSharing ? (
          <View style={styles.centerContent}>
            <View
              style={[
                styles.screenIconBox,
                { backgroundColor: colors.accent, borderColor: colors.primary },
              ]}
            >
              <Feather name="monitor" size={30} color={colors.primary} />
            </View>
            <Text
              style={[
                styles.stageTitle,
                { color: colors.foreground, fontFamily: colors.fontFamily },
              ]}
            >
              You are sharing your screen
            </Text>
            <Text
              style={[
                styles.stageSub,
                { color: colors.mutedForeground, fontFamily: colors.fontFamily },
              ]}
            >
              Encrypted live display stream to {name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop screen sharing"
              onPress={() => void toggleScreenShare().catch((e) => showError('Screen share', e))}
              style={[styles.stopShareBtn, { backgroundColor: colors.destructive }]}
            >
              <Feather name="x-circle" size={16} color="#FFFFFF" />
              <Text style={[styles.stopShareText, { fontFamily: colors.fontFamily }]}>
                Stop Screen Sharing
              </Text>
            </Pressable>
          </View>
        ) : !hasRemoteVideo ? (
          <View style={styles.centerContent}>
            <View
              style={[
                styles.avatarBox,
                { backgroundColor: colors.accent, borderColor: colors.border },
              ]}
            >
              {contact?.avatarPhoto ? (
                <Image source={{ uri: contact.avatarPhoto }} style={styles.avatarImg} />
              ) : (
                <Text
                  style={[
                    styles.avatarInitial,
                    { color: colors.accentForeground, fontFamily: colors.fontFamily },
                  ]}
                >
                  {name.slice(0, 1).toUpperCase()}
                </Text>
              )}
            </View>
            <Text
              style={[
                styles.stageTitle,
                { color: colors.foreground, fontFamily: colors.fontFamily },
              ]}
            >
              {name}
            </Text>
            <Text
              style={[
                styles.stageSub,
                { color: colors.mutedForeground, fontFamily: colors.fontFamily },
              ]}
            >
              {connected
                ? isVideo
                  ? 'Camera paused · Audio connected'
                  : 'End-to-end encrypted voice'
                : `Connecting to @${username}…`}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Bottom Controls */}
      {incoming ? (
        <View
          style={[
            styles.deckCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.incomingGrid}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isVideo ? 'Accept video call' : 'Accept voice call'}
              onPress={() =>
                void acceptCall().catch((error) => showError('Call could not start', error))
              }
              style={[styles.incomingActionBtn, { backgroundColor: colors.primary }]}
            >
              <Feather
                name={isVideo ? 'video' : 'phone'}
                size={20}
                color={colors.primaryForeground}
              />
              <Text
                style={[
                  styles.incomingActionLabel,
                  { color: colors.primaryForeground, fontFamily: colors.fontFamily },
                ]}
              >
                Accept
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decline call"
              onPress={() =>
                void declineCall().catch((error) => showError('Call error', error))
              }
              style={[styles.incomingActionBtn, { backgroundColor: colors.destructive }]}
            >
              <Feather name="phone-off" size={20} color="#FFFFFF" />
              <Text
                style={[
                  styles.incomingActionLabel,
                  { color: '#FFFFFF', fontFamily: colors.fontFamily },
                ]}
              >
                Decline
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Message instead"
              onPress={() => void handleDeclineAndMessage()}
              style={[
                styles.incomingActionBtn,
                {
                  backgroundColor: colors.secondary,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Feather name="message-square" size={20} color={colors.foreground} />
              <Text
                style={[
                  styles.incomingActionLabel,
                  { color: colors.foreground, fontFamily: colors.fontFamily },
                ]}
              >
                Message
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.deckCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {connected ? (
            <View style={styles.deckGrid}>
              <DeckButton
                icon={activeCall.muted ? 'mic-off' : 'mic'}
                label={activeCall.muted ? 'Muted' : 'Mute'}
                active={activeCall.muted}
                colors={colors}
                onPress={toggleCallMicrophone}
              />
              <DeckButton
                icon={isVideo && activeCall.cameraEnabled ? 'video' : 'video-off'}
                label={isVideo && activeCall.cameraEnabled ? 'Cam On' : 'Cam Off'}
                active={isVideo && activeCall.cameraEnabled && !activeCall.screenSharing}
                disabled={!isVideo}
                colors={colors}
                onPress={toggleCallCamera}
              />
              <DeckButton
                icon="monitor"
                label={activeCall.screenSharing ? 'Sharing' : 'Share'}
                active={activeCall.screenSharing}
                colors={colors}
                onPress={() =>
                  void toggleScreenShare().catch((error) => showError('Screen share', error))
                }
              />
              <DeckButton
                icon={activeCall.speakerEnabled ? 'volume-2' : 'volume-x'}
                label={activeCall.speakerEnabled ? 'Speaker' : 'Earpiece'}
                active={activeCall.speakerEnabled}
                colors={colors}
                onPress={toggleCallSpeaker}
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={connected ? 'End encrypted call' : 'Cancel call'}
            onPress={() => void endCall().catch((error) => showError('Call error', error))}
            style={[styles.endCallBtn, { backgroundColor: colors.destructive }]}
          >
            <Feather name="phone-off" size={18} color="#FFFFFF" />
            <Text style={[styles.endCallText, { fontFamily: colors.fontFamily }]}>
              {connected ? 'End Encrypted Call' : 'Cancel Call'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function DeckButton({
  icon,
  label,
  active,
  disabled,
  colors,
  onPress,
}: {
  icon: string;
  label: string;
  active: boolean;
  disabled?: boolean;
  colors: ReturnType<typeof useColors>;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.deckBtn,
        {
          backgroundColor: active ? colors.accent : colors.secondary,
          borderColor: active ? colors.primary : colors.border,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <Feather
        name={icon}
        size={19}
        color={active ? colors.primary : colors.foreground}
      />
      <Text
        style={[
          styles.deckBtnLabel,
          {
            color: active ? colors.primary : colors.foreground,
            fontFamily: colors.fontFamily,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    zIndex: 1000,
    elevation: 30,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 14,
    gap: 12,
  },
  telemetryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  telemetryLeft: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  peerName: {
    fontSize: 16,
    flexShrink: 1,
  },
  peerTag: {
    fontSize: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  metaText: {
    fontSize: 11,
    flexShrink: 1,
  },
  telemetryRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  timerText: {
    fontSize: 14,
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusPillText: {
    fontSize: 10,
    letterSpacing: 0.4,
  },
  stageCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  stageTopBar: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 3,
  },
  stageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  stageChipText: {
    fontSize: 11,
    letterSpacing: 0.3,
  },
  flipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  flipBtnText: {
    fontSize: 12,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
    zIndex: 2,
  },
  incomingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginBottom: 4,
  },
  incomingBadgeText: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 2,
  },
  avatarBox: {
    width: 104,
    height: 104,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: 40,
  },
  callTypeCornerBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 32,
    height: 32,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenIconBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stageTitle: {
    fontSize: 22,
    textAlign: 'center',
  },
  stageSub: {
    fontSize: 13,
    textAlign: 'center',
  },
  stopShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginTop: 6,
  },
  stopShareText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  deckCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 12,
    gap: 10,
  },
  incomingGrid: {
    flexDirection: 'row',
    gap: 9,
  },
  incomingActionBtn: {
    flex: 1,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  incomingActionLabel: {
    fontSize: 13,
  },
  deckGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  deckBtn: {
    flex: 1,
    height: 60,
    borderWidth: 1,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  deckBtnLabel: {
    fontSize: 11,
  },
  endCallBtn: {
    height: 48,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  endCallText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
});
