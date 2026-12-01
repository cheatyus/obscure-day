import { router, usePathname } from 'expo-router';
import {
  BarChart2,
  CreditCard,
  HelpCircle,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Moon,
  ReceiptText,
  Repeat,
  Tag,
  Target,
  User,
  Users,
  Wallet,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { ObscureLogo } from '@/components/PorquimLogo';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

const DRAWER_WIDTH = 296;
const TAB_ROUTES = new Set(['/', '/index', '/chat', '/history', '/analytics', '/familia']);

function project(velocity: number, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

interface NavItem {
  label: string;
  route: string;
  badge?: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}

const MENU_ITEMS: NavItem[] = [
  { label: 'Visão Geral', route: '/', Icon: LayoutGrid },
  { label: 'Chat Obscure Day', route: '/chat', badge: 'No App', Icon: MessageCircle },
  { label: 'Família', route: '/familia', badge: 'Juntos', Icon: Users },
  { label: 'Análises', route: '/analytics', Icon: BarChart2 },
  { label: 'Histórico', route: '/history', Icon: ReceiptText },
  { label: 'Fixos', route: '/fixos', Icon: Repeat },
  { label: 'Metas & Investimentos', route: '/metas', Icon: Target },
  { label: 'Categorias', route: '/categorias', Icon: Tag },
  { label: 'Parcelamentos', route: '/parcelamentos', Icon: CreditCard },
  { label: 'Formas de Pagamento', route: '/pagamentos', Icon: Wallet },
  { label: 'Conta', route: '/conta', Icon: User },
  { label: 'Ajuda', route: '/ajuda', Icon: HelpCircle },
];

export function AppDrawer() {
  const { palette, snapshot, drawerOpen, closeDrawer, toggleDarkMode, clearAllData } = useFinance();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  const [mounted, setMounted] = useState(drawerOpen);
  const translateX = useSharedValue(-DRAWER_WIDTH);
  const startX = useSharedValue(0);

  useEffect(() => {
    if (drawerOpen) {
      setMounted(true);
      translateX.set(
        reduced
          ? 0
          : withSpring(0, { duration: 300, dampingRatio: 0.92, overshootClamping: true }),
      );
    } else if (mounted) {
      if (reduced) {
        translateX.set(-DRAWER_WIDTH);
        setMounted(false);
      } else {
        translateX.set(
          withTiming(-DRAWER_WIDTH, { duration: 220 }, (finished) => {
            if (finished) scheduleOnRN(setMounted, false);
          }),
        );
      }
    }
  }, [drawerOpen, mounted, reduced, translateX]);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    onActivate: () => {
      cancelAnimation(translateX);
      startX.set(translateX.get());
    },
    onUpdate: (e) => {
      const next = Math.min(0, startX.get() + e.translationX);
      translateX.set(next);
    },
    onDeactivate: (e) => {
      const projected = translateX.get() + project(e.velocityX);
      if (projected < -DRAWER_WIDTH * 0.35) {
        translateX.set(
          withSpring(
            -DRAWER_WIDTH,
            { duration: 260, dampingRatio: 1, velocity: e.velocityX, overshootClamping: true },
            (finished) => {
              if (finished) scheduleOnRN(closeDrawer);
            },
          ),
        );
      } else {
        translateX.set(
          withSpring(0, { duration: 280, dampingRatio: 0.88, velocity: e.velocityX, overshootClamping: true }),
        );
      }
    },
  });

  const drawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.get(), [-DRAWER_WIDTH, 0], [0, 1], Extrapolation.CLAMP),
  }));

  if (!mounted) return null;

  const navigateTo = (route: string) => {
    closeDrawer();
    const isCurrent = route === '/' ? pathname === '/' || pathname === '/index' : pathname === route;
    if (isCurrent) return;

    const currentIsTab = TAB_ROUTES.has(pathname);
    const targetIsTab = TAB_ROUTES.has(route);

    if (targetIsTab) {
      router.replace((route === '/' ? '/(tabs)' : `/(tabs)${route}`) as never);
      return;
    }

    if (currentIsTab) {
      router.push(route as never);
    } else {
      router.replace(route as never);
    }
  };

  const handleReset = () => {
    if (Platform.OS === 'web') {
      void clearAllData();
      closeDrawer();
      return;
    }
    Alert.alert(
      'Apagar dados locais',
      'Isso limpa todas as transações e conversas salvas neste aparelho. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar tudo',
          style: 'destructive',
          onPress: () => {
            void clearAllData();
            closeDrawer();
          },
        },
      ],
    );
  };

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={closeDrawer}>
      <View style={styles.root}>
        <Animated.View
          style={[
            styles.backdrop,
            { backgroundColor: palette.overlayBackdrop },
            backdropStyle,
          ]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeDrawer} />
        </Animated.View>

        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              styles.panel,
              {
                width: DRAWER_WIDTH,
                backgroundColor: palette.bgSurface,
                borderRightColor: palette.borderSubtle,
                paddingTop: Math.max(insets.top + 12, 22),
                paddingBottom: Math.max(insets.bottom + 14, 22),
              },
              drawerStyle,
            ]}>
            <View style={styles.brandRow}>
              <ObscureLogo
                size={28}
                color={palette.textPrimary}
              />
              <View>
                <Text style={[styles.brandName, { color: palette.textPrimary }]}>Obscure Day</Text>
                <Text style={[styles.brandSub, { color: palette.textSecondary }]}>
                  Assistente Financeiro
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

            <ScrollView style={styles.menuScroll} showsVerticalScrollIndicator={false}>
              {MENU_ITEMS.map(({ label, route, badge, Icon }) => {
                const isActive =
                  route === '/' ? pathname === '/' || pathname === '/index' : pathname === route;
                const textColor = isActive
                  ? palette.mode === 'dark'
                    ? palette.textPrimary
                    : palette.brandGreenText
                  : palette.textPrimary;
                const iconColor = isActive
                  ? palette.mode === 'dark'
                    ? palette.textPrimary
                    : palette.brandGreenText
                  : palette.textSecondary;

                return (
                  <PressableScale
                    key={route}
                    onPress={() => navigateTo(route)}
                    style={[
                      styles.menuRow,
                      isActive && {
                        backgroundColor:
                          palette.mode === 'dark' ? palette.bgSubtle : palette.brandGreenSoft,
                      },
                    ]}>
                    <View style={styles.menuLeft}>
                      <Icon size={18} color={iconColor} strokeWidth={2} />
                      <Text
                        style={[
                          styles.menuLabel,
                          {
                            color: textColor,
                            fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                          },
                        ]}>
                        {label}
                      </Text>
                    </View>
                    {badge ? (
                      <View style={[styles.badge, { backgroundColor: palette.brandGreen }]}>
                        <Text style={styles.badgeText}>{badge}</Text>
                      </View>
                    ) : null}
                  </PressableScale>
                );
              })}
            </ScrollView>

            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

            <View style={styles.footer}>
              <View style={styles.footerRow}>
                <View style={styles.menuLeft}>
                  <Moon size={18} color={palette.textSecondary} strokeWidth={2} />
                  <Text style={[styles.footerLabel, { color: palette.textPrimary }]}>Modo Escuro</Text>
                </View>
                <Switch
                  value={snapshot.preferences.darkMode}
                  onValueChange={toggleDarkMode}
                  trackColor={{ false: palette.bgSubtle, true: palette.brandGreen }}
                  thumbColor="#FFFFFF"
                  {...(Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {})}
                  accessibilityLabel="Alternar Modo Escuro"
                />
              </View>

              <PressableScale onPress={handleReset} style={styles.footerRow}>
                <View style={styles.menuLeft}>
                  <LogOut size={18} color={palette.textSecondary} strokeWidth={2} />
                  <Text style={[styles.footerLabel, { color: palette.textSecondary }]}>
                    Limpar dados locais
                  </Text>
                </View>
              </PressableScale>
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRightWidth: 1,
    paddingHorizontal: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 6,
    marginBottom: 14,
  },
  brandName: {
    fontFamily: FontFamily.extraBold,
    fontSize: 18,
  },
  brandSub: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    marginVertical: 10,
  },
  menuScroll: {
    flex: 1,
  },
  menuRow: {
    minHeight: 44,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  menuLabel: {
    fontSize: 14,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  footer: {
    gap: 4,
  },
  footerRow: {
    minHeight: 44,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
});
