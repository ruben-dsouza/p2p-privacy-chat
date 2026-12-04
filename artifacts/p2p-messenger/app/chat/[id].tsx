import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@/components/AppIcons';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AudioControl from '@/components/AudioControl';
import ConnectionBanner from '@/components/ConnectionBanner';
import { useColors } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';
import { resolveIdentityUsername } from '@/lib/crypto';
import type { ChatMessage } from '@/lib/types';

function AnimatedBubbleWrapper({
  mine,
  children,
}: {
  mine: boolean;
  children: React.ReactNode;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      useNativeDriver: true,
      damping: 18,
      stiffness: 240,
      mass: 0.75,
    }).start();
  }, [anim]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });
  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1],
  });

  return (
    <Animated.View
      style={[
        styles.messageLine,
        mine ? styles.messageMine : styles.messageTheirs,
        { opacity: anim, transform: [{ translateY }, { scale }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function TypingDots({ color }: { color: string }) {
  const d1 = useRef(new Animated.Value(0.35)).current;
  const d2 = useRef(new Animated.Value(0.35)).current;
  const d3 = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulse = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, { toValue: 1, duration: 280, useNativeDriver: true }),
          Animated.timing(val, { toValue: 0.35, duration: 280, useNativeDriver: true }),
          Animated.delay(360 - delay),
        ]),
      );
    const a1 = pulse(d1, 0);
    const a2 = pulse(d2, 140);
    const a3 = pulse(d3, 280);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [d1, d2, d3]);

  return (
    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
      {[d1, d2, d3].map((val, i) => (
        <Animated.View
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: color,
            opacity: val,
          }}
        />
      ))}
    </View>
  );
}

function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function triggerFileDownload(base64Data: string, mimeType: string, fileName: string) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  try {
    const link = document.createElement('a');
    link.href = `data:${mimeType};base64,${base64Data}`;
    link.download = fileName || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    // Ignore download error
  }
}

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const contactId = Array.isArray(id) ? id[0] : id;
  const {
    contacts,
    messages,
    connectionStatus,
    typing,
    sendText,
    sendAttachment,
    sendTyping,
    markIncomingRead,
    setActiveChatContact,
    startCall,
  } = useMessenger();

  const contact = contacts.find((item) => item.id === contactId);
  const chatMessages = useMemo(
    () => messages.filter((message) => message.contactId === contactId),
    [messages, contactId],
  );
  const [draft, setDraft] = useState('');
  const [recording, setRecording] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [typingSent, setTypingSent] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const sendTypingRef = useRef(sendTyping);

  const navigateHome = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      navigateHome();
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    sendTypingRef.current = sendTyping;
  }, [sendTyping]);

  useEffect(() => {
    setActiveChatContact(contactId ?? null);
    return () => {
      setActiveChatContact(null);
    };
  }, [contactId, setActiveChatContact]);

  useEffect(() => {
    if (contactId) void markIncomingRead(contactId);
  }, [contactId, chatMessages.length, markIncomingRead]);

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (contactId && typingSent) void sendTypingRef.current(contactId, false);
      recorderStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [contactId, typingSent]);

  const status = contactId
    ? connectionStatus[contactId] ?? 'searching'
    : 'offline';
  const isConnected = status === 'connected';

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!contactId) return;
    if (value.trim() && !typingSent) {
      setTypingSent(true);
      void sendTyping(contactId, true);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      setTypingSent(false);
      void sendTyping(contactId, false);
    }, 1000);
  };

  const handleSend = async () => {
    if (!contactId || !draft.trim() || sending) return;
    const message = draft;
    setDraft('');
    setSending(true);
    setTypingSent(false);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    void sendTyping(contactId, false);
    try {
      await sendText(contactId, message);
    } catch (error) {
      Alert.alert(
        'Message not sent',
        error instanceof Error ? error.message : 'Try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleStartCall = async (mode: 'voice' | 'video') => {
    if (!contactId) return;
    try {
      await startCall(contactId, mode);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Please try again.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert('Call could not start: ' + msg);
      } else {
        Alert.alert('Call could not start', msg);
      }
    }
  };

  const handlePickAttachment = async () => {
    if (!contactId || uploadingFile) return;

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar,.apk,*/*';
      input.style.display = 'none';
      document.body.appendChild(input);

      input.onchange = async () => {
        const file = input.files?.[0];
        document.body.removeChild(input);
        if (!file) return;

        setUploadingFile(true);
        try {
          const mime = (file.type || '').toLowerCase();
          let kind: 'image' | 'video' | 'audio' | 'file' = 'file';
          if (mime.startsWith('image/')) kind = 'image';
          else if (mime.startsWith('video/')) kind = 'video';
          else if (mime.startsWith('audio/')) kind = 'audio';

          await sendAttachment(contactId, file, kind);
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'Try again.';
          if (typeof window !== 'undefined') window.alert(msg);
          else Alert.alert('Attachment not sent', msg);
        } finally {
          setUploadingFile(false);
        }
      };

      input.click();
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        quality: 0.82,
        allowsMultipleSelection: false,
      });
      if (result.canceled || !result.assets[0]) return;
      setUploadingFile(true);
      const asset = result.assets[0];
      let file = asset.file;
      if (!file) {
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        file = new File([blob], asset.fileName ?? 'attachment', {
          type: asset.mimeType ?? blob.type ?? 'application/octet-stream',
        });
      }
      const kind = (file.type || '').startsWith('video/') ? 'video' : 'image';
      await sendAttachment(contactId, file, kind);
    } catch (error) {
      Alert.alert(
        'Attachment not sent',
        error instanceof Error ? error.message : 'Try again.',
      );
    } finally {
      setUploadingFile(false);
    }
  };

  const handleVoiceNote = async () => {
    if (!contactId) return;
    if (Platform.OS !== 'web') {
      Alert.alert(
        'Voice notes',
        'Record voice notes in the Capacitor Android app or browser version.',
      );
      return;
    }
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
      return;
    }
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined'
      ) {
        throw new Error(
          'This device browser does not support audio recording.',
        );
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorderStreamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        recorderStreamRef.current = null;
        setRecording(false);
        if (!blob.size) return;
        const file = new File([blob], `voice-note-${Date.now()}.webm`, {
          type: blob.type || 'audio/webm',
        });
        void sendAttachment(contactId, file, 'audio').catch(
          (error: unknown) => {
            Alert.alert(
              'Voice note not sent',
              error instanceof Error ? error.message : 'Try again.',
            );
          },
        );
      };
      recorder.start();
      setRecording(true);
    } catch (error) {
      Alert.alert(
        'Microphone unavailable',
        error instanceof Error
          ? error.message
          : 'Allow microphone access and try again.',
      );
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const mine = item.direction === 'outgoing';
    const bubbleBg = mine ? colors.primary : colors.card;
    const textColor = mine ? colors.primaryForeground : colors.foreground;
    const metaColor = mine ? 'rgba(255, 255, 255, 0.78)' : colors.mutedForeground;

    return (
      <AnimatedBubbleWrapper mine={mine}>
        <View
          style={[
            styles.bubble,
            {
              backgroundColor: bubbleBg,
              borderColor: mine ? colors.primary : colors.border,
              borderWidth: mine ? 0 : 1,
              borderBottomRightRadius: mine ? 5 : 18,
              borderBottomLeftRadius: mine ? 18 : 5,
            },
          ]}
        >
          {item.content.kind === 'image' && item.content.data ? (
            <Pressable
              onPress={() =>
                triggerFileDownload(
                  item.content.data!,
                  item.content.mimeType ?? 'image/jpeg',
                  item.content.fileName ?? 'photo.jpg',
                )
              }
            >
              <Image
                source={{
                  uri: `data:${item.content.mimeType ?? 'image/jpeg'};base64,${item.content.data}`,
                }}
                style={styles.attachmentImage}
                resizeMode="cover"
                accessibilityLabel="Shared image"
              />
            </Pressable>
          ) : null}

          {item.content.kind === 'video' && item.content.data ? (
            <View style={{ marginBottom: 6 }}>
              {Platform.OS === 'web' ? (
                React.createElement('video', {
                  src: `data:${item.content.mimeType ?? 'video/mp4'};base64,${item.content.data}`,
                  controls: true,
                  playsInline: true,
                  style: {
                    width: 230,
                    maxHeight: 220,
                    borderRadius: 12,
                    backgroundColor: '#000',
                  },
                })
              ) : null}
              <Pressable
                onPress={() =>
                  triggerFileDownload(
                    item.content.data!,
                    item.content.mimeType ?? 'video/mp4',
                    item.content.fileName ?? 'video.mp4',
                  )
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 6,
                }}
              >
                <Feather name="download" size={13} color={textColor} />
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 11.5, fontWeight: '700', color: textColor }}
                >
                  Save {item.content.fileName ?? 'video.mp4'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {item.content.kind === 'file' && item.content.data ? (
            <Pressable
              onPress={() =>
                triggerFileDownload(
                  item.content.data!,
                  item.content.mimeType ?? 'application/octet-stream',
                  item.content.fileName ?? 'document',
                )
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: 12,
                backgroundColor: mine ? 'rgba(0,0,0,0.14)' : colors.secondary,
                marginBottom: 4,
              }}
            >
              <Feather name="file-text" size={19} color={textColor} />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 13, fontWeight: '700', color: textColor }}
                >
                  {item.content.fileName ?? 'Shared Document'}
                </Text>
                <Text style={{ fontSize: 10.5, color: metaColor }}>
                  Tap to download file
                </Text>
              </View>
              <Feather name="download" size={15} color={textColor} />
            </Pressable>
          ) : null}

          {item.content.kind === 'audio' && item.content.data ? (
            <AudioControl
              data={item.content.data}
              mimeType={item.content.mimeType ?? 'audio/webm'}
            />
          ) : null}
          {item.content.text ? (
            <Text style={[styles.messageText, { color: textColor }]}>
              {item.content.text}
            </Text>
          ) : null}
          <View style={styles.messageMeta}>
            <Text
              style={[styles.messageTime, { color: metaColor }]}
            >
              {timeLabel(item.createdAt)}
            </Text>
            {mine ? (
              <Text
                accessibilityLabel={
                  item.status === 'queued'
                    ? 'Queued locally'
                    : item.status === 'read'
                      ? 'Read'
                      : 'Delivered directly'
                }
                style={[styles.messageTick, { color: metaColor }]}
              >
                {item.status === 'queued'
                  ? '✓'
                  : '✓✓'}
              </Text>
            ) : null}
          </View>
        </View>
      </AnimatedBubbleWrapper>
    );
  };

  if (!contact) {
    return (
      <View style={[styles.notFound, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.foreground }}>
          This contact is not available on this device.
        </Text>
        <Pressable onPress={navigateHome} style={{ padding: 15 }}>
          <Text style={{ color: colors.primary }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const handle = resolveIdentityUsername(contact);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.chatHeader,
          {
            paddingTop: Math.max(insets.top, 12) + 4,
            backgroundColor: colors.panel,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={navigateHome}
          accessibilityLabel="Back to chats"
          style={styles.backButton}
        >
          <Feather name="chevron-left" size={23} color={colors.mutedForeground} />
        </Pressable>
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <Text style={[styles.avatarText, { color: colors.accentForeground }]}>
            {contact.displayName.slice(0, 2).toUpperCase()}
          </Text>
          {isConnected ? (
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.panel,
                },
              ]}
            />
          ) : null}
        </View>
        <View style={styles.headerCopy}>
          <Text
            numberOfLines={1}
            style={[styles.contactName, { color: colors.foreground }]}
          >
            {contact.displayName}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.connectionText,
              {
                color: isConnected ? colors.primary : colors.mutedForeground,
              },
            ]}
          >
            {isConnected ? `Online · @${handle}` : `@${handle} · Waiting for peer`}
          </Text>
        </View>

        <Pressable
          accessibilityLabel="Start voice call"
          disabled={!isConnected}
          onPress={() => void handleStartCall('voice')}
          style={[
            styles.headerActionBtn,
            {
              opacity: isConnected ? 1 : 0.42,
            },
          ]}
        >
          <Feather name="phone" size={17} color={colors.mutedForeground} />
        </Pressable>
        <Pressable
          accessibilityLabel="Start video call"
          disabled={!isConnected}
          onPress={() => void handleStartCall('video')}
          style={[
            styles.headerActionBtn,
            {
              opacity: isConnected ? 1 : 0.42,
            },
          ]}
        >
          <Feather name="video" size={18} color={colors.mutedForeground} />
        </Pressable>
        <Pressable
          accessibilityLabel="Verify security number"
          onPress={() =>
            router.push({
              pathname: '/chat/verify/[id]',
              params: { id: contact.id },
            })
          }
          style={styles.headerActionBtn}
        >
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={18}
            color={colors.primary}
          />
        </Pressable>
      </View>

      <ConnectionBanner contactId={contact.id} compact />

      {chatMessages.length === 0 ? (
        <View style={[styles.messageList, styles.emptyMessageList]}>
          <View style={styles.emptyChat}>
            <View
              style={[
                styles.lockIcon,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons
                name="lock-check-outline"
                size={24}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              End-to-End Encrypted with {contact.displayName}
            </Text>
            <Text
              style={[styles.emptyCopy, { color: colors.mutedForeground }]}
            >
              Messages are encrypted on your device using X25519 + Ed25519 keys.
              If {contact.displayName} is offline, messages queue locally and
              deliver automatically the moment both apps are open.
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={chatMessages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          ListHeaderComponent={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.mutedForeground }}>Today</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
            </View>
          }
          contentContainerStyle={styles.messageList}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
        />
      )}

      {typing[contact.id] ? (
        <View style={{ paddingHorizontal: 16, paddingVertical: 6, backgroundColor: colors.background }}>
          <View style={[styles.typingPill, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }]}>
            <TypingDots color={colors.primary} />
            <Text style={[styles.typingText, { color: colors.foreground }]}>
              {contact.displayName} is typing…
            </Text>
          </View>
        </View>
      ) : null}

      <View
        style={[
          styles.composerWrap,
          {
            backgroundColor: colors.panel,
            borderTopColor: colors.border,
            paddingBottom: Math.max(
              insets.bottom,
              Platform.OS === 'web' ? 20 : 10,
            ),
          },
        ]}
      >
        <View style={styles.composerRow}>
          <Pressable
            onPress={() => void handlePickAttachment()}
            disabled={uploadingFile}
            accessibilityLabel="Attach photo, video, or file"
            style={styles.composerIcon}
          >
            {uploadingFile ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Feather name="paperclip" size={18} color={colors.mutedForeground} />
            )}
          </Pressable>
          <TextInput
            value={draft}
            onChangeText={handleDraftChange}
            placeholder={
              isConnected
                ? 'Write a message'
                : 'Write a message (queues until online)'
            }
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={4000}
            style={[
              styles.input,
              {
                backgroundColor: colors.input,
                borderColor: colors.border,
                color: colors.foreground,
              },
            ]}
            accessibilityLabel="Message"
          />
          {draft.trim() ? (
            <Pressable
              onPress={() => void handleSend()}
              disabled={sending}
              accessibilityLabel="Send message"
              style={[
                styles.sendButton,
                {
                  backgroundColor: colors.primary,
                  opacity: sending ? 0.6 : 1,
                },
              ]}
            >
              {sending ? (
                <ActivityIndicator
                  color={colors.primaryForeground}
                  size="small"
                />
              ) : (
                <Feather
                  name="send"
                  size={16}
                  color={colors.primaryForeground}
                />
              )}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void handleVoiceNote()}
              accessibilityLabel={
                recording ? 'Stop voice note' : 'Record voice note'
              }
              style={[
                styles.sendButton,
                {
                  backgroundColor: recording
                    ? colors.destructive
                    : colors.secondary,
                },
              ]}
            >
              <Feather
                name={recording ? 'square' : 'mic'}
                size={16}
                color={
                  recording ? colors.destructiveForeground : colors.mutedForeground
                }
              />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  notFound: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  chatHeader: {
    minHeight: 60,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backButton: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13.5, fontWeight: '700' },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  contactName: { fontSize: 14.5, fontWeight: '700' },
  connectionText: { fontSize: 11.5, marginTop: 1 },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageList: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 16,
  },
  emptyMessageList: { flex: 1 },
  emptyChat: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  lockIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 16, textAlign: 'center', fontWeight: '700' },
  emptyCopy: {
    marginTop: 8,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  typingPill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 6,
  },
  typingText: { fontSize: 11.5, fontWeight: '600' },
  messageLine: { flexDirection: 'row', marginVertical: 4 },
  messageMine: { justifyContent: 'flex-end' },
  messageTheirs: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '78%',
    minWidth: 84,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingTop: 9,
    paddingBottom: 7,
  },
  attachmentImage: {
    width: 230,
    height: 190,
    borderRadius: 12,
    marginBottom: 5,
    backgroundColor: 'transparent',
  },
  messageText: { fontSize: 14, lineHeight: 20 },
  messageMeta: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  messageTime: { fontSize: 10 },
  messageTick: { fontSize: 10.5, fontWeight: '800', letterSpacing: -1 },
  composerWrap: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  composerIcon: {
    width: 38,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 130,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 9,
    fontSize: 13.5,
    textAlignVertical: 'center',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
