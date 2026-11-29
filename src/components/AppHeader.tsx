import { router } from 'expo-router';
import { Menu, Search } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ObscureLogo } from '@/components/PorquimLogo';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

interface AppHeaderProps {
  title?: string;
  onSearchPress?: () => void;
  rightSlot?: React.ReactNode;
}

export function AppHeader({ title = 'Obscure Day', onSearchPress, rightSlot }: AppHeaderProps) {
  const { palette, openDrawer } = useFinance();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingTop: Math.max(insets.top, 8),
          backgroundColor: palette.bgSurface,
          borderBottomColor: palette.borderSubtle,
        },
      ]}>
      <View style={styles.bar}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Abrir menu lateral"
          onPress={openDrawer}
          style={[
            styles.iconBtn,
            {
              backgroundColor: palette.bgCanvas,
              borderColor: palette.borderSubtle,
            },
          ]}>
          <Menu size={20} color={palette.textPrimary} strokeWidth={2} />
        </PressableScale>

        <View style={styles.brandCenter}>
          <ObscureLogo
            size={26}
            color={palette.textPrimary}
          />
          <Text style={[styles.brandText, { color: palette.textPrimary }]}>{title}</Text>
        </View>

        {rightSlot ? (
          rightSlot
        ) : (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Buscar no histórico"
            onPress={() => {
              if (onSearchPress) onSearchPress();
              else router.push('/(tabs)/history');
            }}
            style={[
              styles.iconBtn,
              {
                backgroundColor: palette.bgCanvas,
                borderColor: palette.borderSubtle,
              },
            ]}>
            <Search size={19} color={palette.textPrimary} strokeWidth={2} />
          </PressableScale>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: 1,
  },
  bar: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontFamily: FontFamily.extraBold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
});
