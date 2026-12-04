import React, { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@/components/AppIcons';
import { Tabs } from 'expo-router';
type FloatingTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useMessenger } from '@/context/MessengerContext';

function FloatingIosTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { messages } = useMessenger();
  const isLight = colors.themeMode === 'light';

  const unreadCount = useMemo(
    () => messages.filter((m) => m.direction === 'incoming' && !m.readAt).length,
    [messages],
  );

  const bottomOffset = Math.max(insets.bottom, 12);

  const iconForRoute = (name: string) => {
    if (name === 'index') return 'message-circle';
    if (name === 'contacts') return 'users';
    return 'settings';
  };

  const labelForRoute = (name: string, title?: string) => {
    if (title) return title;
    if (name === 'index') return 'Chats';
    if (name === 'contacts') return 'Contacts';
    return 'Settings';
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dockOverlay, { paddingBottom: bottomOffset }]}
    >
      <View
        style={[
          styles.dockCapsule,
          {
            backgroundColor: isLight
              ? 'rgba(255, 255, 255, 0.90)'
              : 'rgba(28, 32, 37, 0.90)',
            borderColor: isLight
              ? 'rgba(255, 255, 255, 0.95)'
              : 'rgba(255, 255, 255, 0.10)',
            ...(Platform.OS === 'web'
              ? ({
                  backdropFilter: 'blur(22px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(22px) saturate(180%)',
                  boxShadow: isLight
                    ? '0 10px 28px rgba(32, 34, 38, 0.12), 0 2px 6px rgba(32, 34, 38, 0.06)'
                    : '0 12px 32px rgba(0, 0, 0, 0.48), 0 2px 6px rgba(0, 0, 0, 0.28)',
                } as object)
              : {
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: isLight ? 0.12 : 0.4,
                  shadowRadius: 18,
                  elevation: 12,
                }),
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const label = labelForRoute(route.name, options.title);
          const iconName = iconForRoute(route.name);
          const showBadge = route.name === 'index' && unreadCount > 0;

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

          const activeColor = isLight ? colors.primaryDeep : colors.primary;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={[
                styles.tabItem,
                isFocused && {
                  backgroundColor: colors.accent,
                },
              ]}
            >
              <View style={styles.iconWrap}>
                <Feather
                  name={iconName}
                  size={19}
                  color={isFocused ? activeColor : colors.mutedForeground}
                />
                {showBadge ? (
                  <View
                    style={[
                      styles.badgePill,
                      {
                        backgroundColor: colors.primary,
                        borderColor: isLight ? '#ffffff' : '#1c2025',
                      },
                    ]}
                  >
                    <Text style={styles.badgeText}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: isFocused ? activeColor : colors.mutedForeground,
                    fontWeight: isFocused ? '700' : '500',
                  },
                ]}
              >
                {label}
              </Text>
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
      tabBar={(props) => <FloatingIosTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Chats' }} />
      <Tabs.Screen name="contacts" options={{ title: 'Contacts' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  dockCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 99,
    borderWidth: 1,
    padding: 5,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 99,
    gap: 2,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    position: 'absolute',
    top: -4,
    right: -12,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 10.5,
    letterSpacing: -0.1,
  },
});
