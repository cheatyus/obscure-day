import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { FontFamily } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { CategoryBreakdownItem } from '@/services/financeCalculations';
import type { CategoryId } from '@/types/finance';
import { formatBRL, formatPercent } from '@/utils/formatters';

interface DonutChartProps {
  items: CategoryBreakdownItem[];
  total: number;
  selectedCategoryId: CategoryId | null;
  onSelectCategory: (id: CategoryId | null) => void;
  size?: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describeRingArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number,
): string {
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArcFlag = endAngle - startAngle > Math.PI ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function DonutChart({
  items,
  total,
  selectedCategoryId,
  onSelectCategory,
  size = 188,
}: DonutChartProps) {
  const { palette } = useFinance();
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 4;
  const innerR = outerR * 0.62;

  const selected = items.find((i) => i.categoryId === selectedCategoryId) ?? null;

  if (items.length === 0 || total <= 0) {
    return (
      <View style={[styles.emptyCircle, { width: size, height: size, borderColor: palette.bgSubtle }]}>
        <Text style={[styles.emptyLabel, { color: palette.textSecondary }]}>Sem gastos</Text>
      </View>
    );
  }

  // Single category takes almost full circle cleanly without degenerate 360° arc bug
  if (items.length === 1) {
    const only = items[0];
    const path = describeRingArc(cx, cy, outerR, innerR, -Math.PI / 2, Math.PI * 1.499);
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <G>
            <Path
              d={path}
              fill={only.color}
              onPress={() => onSelectCategory(selectedCategoryId === only.categoryId ? null : only.categoryId)}
            />
          </G>
        </Svg>
        <Pressable
          onPress={() => onSelectCategory(null)}
          style={styles.centerOverlay}
          accessibilityLabel="Resumo da categoria">
          <Text style={[styles.centerTag, { color: palette.textSecondary }]} numberOfLines={1}>
            {only.label}
          </Text>
          <Text style={[styles.centerValue, { color: palette.textPrimary }]} numberOfLines={1}>
            {formatBRL(only.amount)}
          </Text>
        </Pressable>
      </View>
    );
  }

  const gapRad = 0.045;
  let currentAngle = -Math.PI / 2;
  const arcs = items.map((item) => {
    const rawSpan = (item.amount / total) * Math.PI * 2;
    const span = Math.max(0.06, rawSpan - gapRad);
    const start = currentAngle;
    const end = start + span;
    currentAngle += rawSpan;

    const isSelected = selectedCategoryId === item.categoryId;
    const isDimmed = selectedCategoryId !== null && !isSelected;
    const activeOuter = isSelected ? outerR + 3 : outerR;
    return {
      item,
      path: describeRingArc(cx, cy, activeOuter, innerR, start, end),
      opacity: isDimmed ? 0.32 : 1,
    };
  });

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G>
          {arcs.map(({ item, path, opacity }) => (
            <Path
              key={item.categoryId}
              d={path}
              fill={item.color}
              opacity={opacity}
              onPress={() =>
                onSelectCategory(selectedCategoryId === item.categoryId ? null : item.categoryId)
              }
            />
          ))}
        </G>
      </Svg>
      <Pressable
        onPress={() => onSelectCategory(null)}
        style={styles.centerOverlay}
        accessibilityLabel="Limpar seleção de categoria">
        <Text style={[styles.centerTag, { color: palette.textSecondary }]} numberOfLines={1}>
          {selected ? selected.label : 'Total gasto'}
        </Text>
        <Text style={[styles.centerValue, { color: palette.textPrimary }]} numberOfLines={1}>
          {formatBRL(selected ? selected.amount : total)}
        </Text>
        {selected ? (
          <Text style={[styles.centerPct, { color: selected.color }]}>
            {formatPercent(selected.percentage)}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerOverlay: {
    position: 'absolute',
    width: 104,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  centerTag: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    textAlign: 'center',
  },
  centerValue: {
    fontFamily: FontFamily.extraBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    marginTop: 2,
  },
  centerPct: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  emptyCircle: {
    borderRadius: 999,
    borderWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
});
