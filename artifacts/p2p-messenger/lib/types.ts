export interface PublicIdentity {
  signPublic: string;
  boxPublic: string;
  displayName: string;
  username?: string;
  avatarPhoto?: string;
  avatarColorId?: string;
}

export interface LocalIdentity extends PublicIdentity {
  signSecret: string;
  boxSecret: string;
  createdAt: number;
}

export interface Contact extends PublicIdentity {
  id: string;
  addedAt: number;
  alias?: string;
}

export interface DirectoryProfile extends PublicIdentity {
  username: string;
  updatedAt: number;
  lastSeenAt: number;
}

export interface MessageContent {
  id: string;
  kind: 'text' | 'image' | 'audio' | 'video' | 'file';
  text?: string;
  fileName?: string;
  mimeType?: string;
  data?: string;
  createdAt: number;
}

export interface EncryptedEnvelope {
  version: 1;
  sender: string;
  recipient: string;
  nonce: string;
  ciphertext: string;
  signature: string;
}

export type CallMode = 'voice' | 'video';
export type CallPhase = 'incoming' | 'outgoing' | 'connecting' | 'connected';

export interface IceCandidatePayload {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: number | string | null;
}

export type CallSignal =
  | { kind: 'call-offer'; callId: string; mode: CallMode; sdp: string }
  | { kind: 'call-answer'; callId: string; sdp: string }
  | { kind: 'call-candidate'; callId: string; candidate: IceCandidatePayload }
  | { kind: 'call-reject' | 'call-end'; callId: string };

export interface ActiveCall {
  contactId: string;
  callId: string;
  mode: CallMode;
  phase: CallPhase;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  cameraEnabled: boolean;
  screenSharing: boolean;
  speakerEnabled: boolean;
  cameraFacing: 'user' | 'environment';
  connectedAt: number | null;
}

export type SecurePayload =
  | { kind: 'hello' }
  | { kind: 'hello-ack' }
  | { kind: 'ping'; timestamp: number }
  | { kind: 'pong'; timestamp: number }
  | { kind: 'message'; message: MessageContent }
  | { kind: 'ack'; messageId: string }
  | { kind: 'read'; messageId: string }
  | { kind: 'typing'; active: boolean }
  | CallSignal;

export interface ChatMessage {
  id: string;
  contactId: string;
  direction: 'incoming' | 'outgoing';
  content: MessageContent;
  createdAt: number;
  status: 'queued' | 'delivered' | 'read';
  readAt?: number;
}

export interface OutboxItem {
  id: string;
  contactId: string;
  envelope: EncryptedEnvelope;
  createdAt: number;
}

export interface AppPreferences {
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  readReceiptsEnabled: boolean;
  typingIndicatorsEnabled: boolean;
  publicDirectoryEnabled: boolean;
  incognitoMode: boolean;
}

export interface InAppNotification {
  id: string;
  contactId: string;
  title: string;
  body: string;
  createdAt: number;
}

export interface LocalSnapshot {
  identity: LocalIdentity | null;
  contacts: Contact[];
  messages: ChatMessage[];
}

export type ConnectionStatus = 'searching' | 'connected' | 'offline';
export type NodeStatus = 'online' | 'connecting' | 'offline';

export interface CallLogEntry {
  id: string;
  contactId: string;
  displayName: string;
  username: string;
  mode: CallMode;
  direction: 'incoming' | 'outgoing';
  missed: boolean;
  startedAt: number;
  durationSec: number;
}
