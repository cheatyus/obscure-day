import * as Haptics from 'expo-haptics';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { TransactionType } from '@/types/finance';

const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

interface SegmentedControlProps {
  value: TransactionType;
  onChange: (next: TransactionType) => void;
}

export function SegmentedControl({ value, onChange }: SegmentedControlProps) {
  const { palette } = useFinance();
  const reduced = useReducedMotion();
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const indicatorX = useSharedValue(4);
  const indicatorW = useSharedValue(0);

  useEffect(() => {
    const target = layouts[value];
    if (!target) return;
    if (reduced || indicatorW.get() === 0) {
      indicatorX.set(target.x);
      indicatorW.set(target.width);
    } else {
      indicatorX.set(withTiming(target.x, { duration: 220, easing: EASE_IN_OUT }));
      indicatorW.set(withTiming(target.width, { duration: 220, easing: EASE_IN_OUT }));
    }
  }, [value, layouts, reduced, indicatorX, indicatorW]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.get() }],
    width: indicatorW.get(),
  }));

  const handleSelect = (next: TransactionType) => {
    if (next === value) return;
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    onChange(next);
  };

  return (
    <View style={[styles.track, { backgroundColor: palette.bgSubtle }]} accessibilityRole="tablist">
      <Animated.View
        pointerEvents="none"
        style={[
          styles.indicator,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          pillStyle,
        ]}
      />
      {(['income', 'expense'] as const).map((tab) => {
        const isActive = value === tab;
        const color = isActive ? palette.textPrimary : palette.textSecondary;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setLayouts((prev) => {
                const cur = prev[tab];
                if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) {
                  return prev;
                }
                return { ...prev, [tab]: { x, width } };
              });
            }}
            onPress={() => handleSelect(tab)}
            style={styles.segmentBtn}>
            {tab === 'income' ? (
              <ArrowUpRight size={15} color={color} strokeWidth={2.2} />
            ) : (
              <ArrowDownRight size={15} color={color} strokeWidth={2.2} />
            )}
            <Text style={[styles.label, { color }]}>
              {tab === 'income' ? 'Entradas' : 'Saídas'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: Radii.pill,
    padding: 4,
    height: 48,
    position: 'relative',
    alignItems: 'center',
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    zIndex: 1,
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
});
