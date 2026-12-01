import { ChevronRight } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { computeFamilyCategoryRows } from '@/services/familyCalculations';
import type { CategoryId, FamilyTransaction } from '@/types/finance';
import { formatBRL, pluralizePt } from '@/utils/formatters';

interface FamilyCategoriesViewProps {
  transactions: FamilyTransaction[];
  selectedMemberUid: string | 'all';
  activeScopeName: string;
  onSelectCategory: (categoryId: CategoryId) => void;
}

export function FamilyCategoriesView({
  transactions,
  selectedMemberUid,
  activeScopeName,
  onSelectCategory,
}: FamilyCategoriesViewProps) {
  const { palette } = useFinance();

  const rows = useMemo(
    () => computeFamilyCategoryRows(transactions, selectedMemberUid),
    [transactions, selectedMemberUid],
  );

  return (
    <View style={styles.container}>
      <Text style={[styles.hint, { color: palette.textSecondary }]}>
        Categorias em {activeScopeName}. Toque em qualquer uma para abrir o histórico filtrado.
      </Text>

      {rows.map((cat) => (
        <PressableScale
          key={cat.categoryId}
          onPress={() => onSelectCategory(cat.categoryId)}
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <View style={styles.left}>
            <View style={[styles.pill, { backgroundColor: cat.color }]}>
              <Text style={styles.pillText}>{cat.label}</Text>
            </View>
            <Text style={[styles.countText, { color: palette.textSecondary }]}>
              {pluralizePt(cat.count, 'lançamento', 'lançamentos')}
            </Text>
          </View>

          <View style={styles.right}>
            <Text style={[styles.amount, { color: palette.textPrimary }]}>
              {formatBRL(cat.total)}
            </Text>
            <ChevronRight size={17} color={palette.textSecondary} />
          </View>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  hint: { fontFamily: FontFamily.medium, fontSize: 12, paddingHorizontal: 2 },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: { gap: 6, alignItems: 'flex-start' },
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radii.pill },
  pillText: { fontFamily: FontFamily.bold, fontSize: 12, color: '#FFFFFF' },
  countText: { fontFamily: FontFamily.medium, fontSize: 12 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: { fontFamily: FontFamily.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
});
