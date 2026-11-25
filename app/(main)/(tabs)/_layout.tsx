import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';

type IoniconName = keyof typeof Ionicons.glyphMap;

function TabIcon({ focused, color, icon, activeIcon }: { focused: boolean; color: string; icon: IoniconName; activeIcon: IoniconName }) {
  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      <Ionicons name={focused ? activeIcon : icon} size={21} color={color} />
    </View>
  );
}

const tabIcon = (icon: IoniconName, activeIcon: IoniconName) => {
  const renderIcon = ({ focused, color }: { focused: boolean; color: string }) => (
    <TabIcon focused={focused} color={color} icon={icon} activeIcon={activeIcon} />
  );
  renderIcon.displayName = `TabIcon(${activeIcon})`;
  return renderIcon;
};

export default function MainTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: Colors.background,
        },
        headerTitleStyle: {
          fontSize: 24,
          fontWeight: '800',
          color: Colors.primary,
          letterSpacing: -0.4,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarItemStyle: {
          paddingTop: 6,
        },
        tabBarStyle: {
          backgroundColor: Colors.surface,
          height: 64 + bottomPad,
          paddingBottom: bottomPad,
          borderTopWidth: 0,
          ...Platform.select({
            ios: {
              shadowColor: Colors.primary,
              shadowOpacity: 0.08,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: -4 },
            },
            android: { elevation: 16 },
          }),
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Home',
          headerShown: false,
          tabBarIcon: tabIcon('grid-outline', 'grid'),
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          title: 'Clients',
          tabBarIcon: tabIcon('people-outline', 'people'),
        }}
      />
      <Tabs.Screen
        name="loans"
        options={{
          title: 'Loans',
          tabBarIcon: tabIcon('briefcase-outline', 'briefcase'),
        }}
      />
      <Tabs.Screen
        name="payments"
        options={{
          title: 'Payments',
          tabBarIcon: tabIcon('wallet-outline', 'wallet'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          headerShown: false,
          tabBarIcon: tabIcon('person-circle-outline', 'person-circle'),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: '#E6EBF4',
  },
});
