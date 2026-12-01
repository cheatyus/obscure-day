import { Tabs } from 'expo-router';
import { BarChart2, History, LayoutGrid, MessageCircle, Users } from 'lucide-react-native';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, getTabBarBottomPadding, getTabBarHeight } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

export default function TabsLayout() {
  const { palette } = useFinance();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === 'web';
  const bottomPad = getTabBarBottomPadding(insets.bottom, isWeb);
  const tabHeight = getTabBarHeight(insets.bottom, isWeb);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: palette.brandGreenText,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarStyle: {
          backgroundColor: palette.tabBarBg,
          borderTopColor: palette.borderSubtle,
          borderTopWidth: 1,
          height: tabHeight,
          paddingTop: 4,
          paddingBottom: bottomPad,
        },
        tabBarIconStyle: styles.tabIcon,
        tabBarItemStyle: styles.tabItem,
        tabBarLabelStyle: styles.tabLabel,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ color }) => (
            <LayoutGrid size={20} color={color} strokeWidth={2} />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat IA',
          tabBarIcon: ({ color }) => (
            <MessageCircle size={20} color={color} strokeWidth={2.1} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Histórico',
          tabBarIcon: ({ color }) => (
            <History size={20} color={color} strokeWidth={2} />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Análises',
          tabBarIcon: ({ color }) => (
            <BarChart2 size={20} color={color} strokeWidth={2} />
          ),
        }}
      />
      <Tabs.Screen
        name="familia"
        options={{
          title: 'Família',
          tabBarIcon: ({ color }) => (
            <Users size={20} color={color} strokeWidth={2} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon: {
    height: 22,
    marginTop: 0,
  },
  tabItem: {
    paddingVertical: 0,
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    lineHeight: 14,
    marginTop: 2,
  },
});
