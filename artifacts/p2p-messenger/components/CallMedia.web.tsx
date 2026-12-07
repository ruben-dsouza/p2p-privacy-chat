import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ActiveCall } from '@/lib/types';

export default function CallMedia({
  call,
  backgroundColor,
  borderColor,
}: {
  call: ActiveCall;
  backgroundColor: string;
  borderColor?: string;
}) {
  const remoteRef = useRef<HTMLVideoElement | HTMLAudioElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = remoteRef.current;
    if (!element) return;
    element.srcObject = call.remoteStream;
    if (call.remoteStream) {
      void element.play().catch(() => undefined);
    }
  }, [call.remoteStream, call.mode]);

  useEffect(() => {
    const element = localRef.current;
    if (!element) return;
    element.srcObject = call.localStream;
    if (call.localStream) {
      void element.play().catch(() => undefined);
    }
  }, [call.localStream, call.mode, call.cameraEnabled, call.screenSharing]);

  const hasRemoteVideo =
    Boolean(call.remoteStream) && call.remoteStream!.getVideoTracks().length > 0;
  const showLocalPip =
    Boolean(call.localStream) &&
    !call.screenSharing &&
    call.mode === 'video' &&
    call.cameraEnabled;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: 22 }]}
    >
      {call.remoteStream
        ? hasRemoteVideo
          ? React.createElement('video', {
              ref: (element: HTMLVideoElement | null) => {
                remoteRef.current = element;
              },
              autoPlay: true,
              playsInline: true,
              style: { ...styles.remoteMedia, backgroundColor },
            })
          : React.createElement('audio', {
              ref: (element: HTMLAudioElement | null) => {
                remoteRef.current = element;
              },
              autoPlay: true,
              style: styles.hiddenAudio,
            })
        : null}
      {showLocalPip
        ? React.createElement('video', {
            ref: (element: HTMLVideoElement | null) => {
              localRef.current = element;
            },
            autoPlay: true,
            muted: true,
            playsInline: true,
            style: {
              ...styles.localMedia,
              backgroundColor,
              borderColor: borderColor ?? 'rgba(255,255,255,0.2)',
              transform: call.cameraFacing === 'user' ? 'scaleX(-1)' : 'none',
            },
          })
        : null}
    </View>
  );
}

const styles: Record<string, React.CSSProperties> = {
  remoteMedia: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  localMedia: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 96,
    height: 136,
    objectFit: 'cover',
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'solid',
    boxShadow: '0 10px 26px rgba(0,0,0,0.4)',
  },
  hiddenAudio: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    pointerEvents: 'none',
  },
};
