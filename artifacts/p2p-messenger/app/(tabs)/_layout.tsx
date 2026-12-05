import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Tabs } from 'expo-router';
import { useColors, useSafeInsets } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';

type FloatingTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

const AVATAR_SWATCH_MAP: Record<string, string> = {
  sage: '#5e8b7e',
  rose: '#b07488',
  blue: '#5d7d9e',
  brick: '#b5605c',
  charcoal: '#2c3138',
};

function ChatDockIcon({ filled, color }: { filled: boolean; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {filled ? (
        <>
          <Circle cx={9} cy={11.5} r={1.15} fill="#181b1f" />
          <Circle cx={12.5} cy={11.5} r={1.15} fill="#181b1f" />
          <Circle cx={16} cy={11.5} r={1.15} fill="#181b1f" />
        </>
      ) : null}
    </Svg>
  );
}

function CallsDockIcon({ filled, color }: { filled: boolean; color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PeersDockIcon({ filled, color }: { filled: boolean; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle
        cx={9}
        cy={7.5}
        r={3.6}
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={2.1}
      />
      <Path
        d="M2.5 20v-1.6a4.4 4.4 0 0 1 4.4-4.4h4.2a4.4 4.4 0 0 1 4.4 4.4V20"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
      />
      <Circle
        cx={17.2}
        cy={8.5}
        r={2.7}
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.9}
      />
      <Path
        d="M17.5 14.3a3.6 3.6 0 0 1 3.7 3.6V20"
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function FloatingStadiumDock({ state, descriptors, navigation }: FloatingTabBarProps) {
  const colors = useColors();
  const insets = useSafeInsets();
  const { messages, callLogs, identity } = useMessenger();
  const isLight = colors.themeMode === 'light';
  const [capsuleWidth, setCapsuleWidth] = useState(0);

  const slideAnim = useRef(new Animated.Value(state.index)).current;
  const scaleAnims = useRef(
    state.routes.map((_, i) => new Animated.Value(i === state.index ? 1 : 0.94)),
  ).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: state.index,
      useNativeDriver: true,
      damping: 20,
      stiffness: 260,
      mass: 0.85,
    }).start();

    state.routes.forEach((_, idx) => {
      Animated.spring(scaleAnims[idx], {
        toValue: idx === state.index ? 1 : 0.94,
        useNativeDriver: true,
        damping: 18,
        stiffness: 240,
      }).start();
    });
  }, [state.index, slideAnim, scaleAnims, state.routes]);

  const unreadCount = useMemo(
    () => messages.filter((m) => m.direction === 'incoming' && !m.readAt).length,
    [messages],
  );
  const missedCount = useMemo(
    () => callLogs.filter((c) => c.missed).length,
    [callLogs],
  );

  const bottomOffset = Math.max(insets.bottom, 12);
  const tabCount = state.routes.length;
  const innerPadding = 5;
  const usableWidth = Math.max(0, capsuleWidth - innerPadding * 2);
  const pillWidth = tabCount > 0 ? usableWidth / tabCount : 0;

  const translateX = slideAnim.interpolate({
    inputRange: state.routes.map((_, i) => i),
    outputRange: state.routes.map((_, i) => i * pillWidth),
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    setCapsuleWidth(e.nativeEvent.layout.width);
  };

  const userInitials = (identity?.displayName || 'ME')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const avatarBg =
    identity?.avatarColorId && AVATAR_SWATCH_MAP[identity.avatarColorId]
      ? AVATAR_SWATCH_MAP[identity.avatarColorId]
      : colors.primary;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dockOverlay, { paddingBottom: bottomOffset }]}
    >
      <View
        onLayout={handleLayout}
        style={[
          styles.dockCapsule,
          {
            backgroundColor: isLight
              ? 'rgba(32, 35, 40, 0.94)'
              : 'rgba(25, 28, 33, 0.94)',
            borderColor: 'rgba(255, 255, 255, 0.09)',
            ...(Platform.OS === 'web'
              ? ({
                  backdropFilter: 'blur(22px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(22px) saturate(180%)',
                  boxShadow: isLight
                    ? '0 14px 32px rgba(24, 26, 30, 0.24), 0 3px 8px rgba(24, 26, 30, 0.12)'
                    : '0 16px 36px rgba(0, 0, 0, 0.62), 0 3px 8px rgba(0, 0, 0, 0.35)',
                } as object)
              : {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: isLight ? 0.24 : 0.55,
                  shadowRadius: 20,
                  elevation: 14,
                }),
          },
        ]}
      >
        {pillWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              {
                width: pillWidth,
                transform: [{ translateX }],
              },
            ]}
          />
        ) : null}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const iconColor = isFocused ? '#ffffff' : 'rgba(255, 255, 255, 0.72)';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.title ?? route.name}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabItem}
            >
              <Animated.View
                style={{ transform: [{ scale: scaleAnims[index] }] }}
              >
                {route.name === 'index' ? (
                  <View style={styles.iconWrap}>
                    <ChatDockIcon filled={isFocused} color={iconColor} />
                    {unreadCount > 0 ? <View style={styles.redDot} /> : null}
                  </View>
                ) : route.name === 'calls' ? (
                  <View style={styles.iconWrap}>
                    <CallsDockIcon filled={isFocused} color={iconColor} />
                    {missedCount > 0 ? <View style={styles.redDot} /> : null}
                  </View>
                ) : route.name === 'contacts' ? (
                  <PeersDockIcon filled={isFocused} color={iconColor} />
                ) : identity?.avatarPhoto ? (
                  <Image
                    source={{ uri: identity.avatarPhoto }}
                    style={[
                      styles.avatarImg,
                      {
                        borderColor: isFocused
                          ? '#ffffff'
                          : 'rgba(255, 255, 255, 0.35)',
                        borderWidth: isFocused ? 2 : 1.5,
                      },
                    ]}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatarCircle,
                      {
                        backgroundColor: avatarBg,
                        borderColor: isFocused
                          ? '#ffffff'
                          : 'rgba(255, 255, 255, 0.35)',
                        borderWidth: isFocused ? 2 : 1.5,
                      },
                    ]}
                  >
                    <Text style={styles.avatarInitials}>{userInitials}</Text>
                  </View>
                )}
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingStadiumDock {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Chats' }} />
      <Tabs.Screen name="calls" options={{ title: 'Call History' }} />
      <Tabs.Screen name="contacts" options={{ title: 'Contacts' }} />
      <Tabs.Screen name="settings" options={{ title: 'Profile & Settings' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  dockCapsule: {
    position: 'relative',
    width: '100%',
    maxWidth: 300,
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 99,
    borderWidth: 1,
    padding: 5,
  },
  activeIndicator: {
    position: 'absolute',
    left: 5,
    top: 5,
    bottom: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 99,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  redDot: {
    position: 'absolute',
    bottom: -1,
    right: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    borderWidth: 1.5,
    borderColor: '#1c1f24',
  },
  avatarImg: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
});
