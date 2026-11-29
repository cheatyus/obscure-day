import { Menu } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

interface SubPageHeaderProps {
  title: string;
  rightSlot?: React.ReactNode;
}

export function SubPageHeader({ title, rightSlot }: SubPageHeaderProps) {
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
          onPress={openDrawer}
          accessibilityRole="button"
          accessibilityLabel="Abrir menu lateral"
          style={[
            styles.menuBtn,
            { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
          ]}>
          <Menu size={20} color={palette.textPrimary} strokeWidth={2} />
        </PressableScale>
        <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.rightBox}>{rightSlot}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderBottomWidth: 1 },
  bar: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FontFamily.extraBold,
    fontSize: 17,
  },
  rightBox: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
});
