import { Link2, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { FAMILY_GREEN_FILL, getFamilyGreenInk } from '@/components/family/familyTheme';
import { PressableScale } from '@/components/PressableScale';
import { TransactionRow } from '@/components/TransactionRow';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import { normalizeText } from '@/services/chatParser';
import type { CategoryId, FamilyTransaction } from '@/types/finance';
import { formatBRL, pluralizePt } from '@/utils/formatters';

export type FamilyHistoryFilter = 'all' | 'income' | 'expense' | 'with_link';

interface FamilyHistoryViewProps {
  transactions: FamilyTransaction[];
  currentUid: string | null;
  memberColorMap: Map<string, string>;
  filter: FamilyHistoryFilter;
  onChangeFilter: (f: FamilyHistoryFilter) => void;
  selectedCategory: CategoryId | null;
  onClearCategory: () => void;
  onPressTransaction: (tx: FamilyTransaction) => void;
}

export function FamilyHistoryView({
  transactions,
  currentUid,
  memberColorMap,
  filter,
  onChangeFilter,
  selectedCategory,
  onClearCategory,
  onPressTransaction,
}: FamilyHistoryViewProps) {
  const { palette } = useFinance();
  const greenInk = getFamilyGreenInk(palette);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const filtered = useMemo(() => {
    const q = normalizeText(searchQuery);
    return transactions.filter((tx) => {
      if (filter === 'income' && tx.type !== 'income') return false;
      if (filter === 'expense' && tx.type !== 'expense') return false;
      if (filter === 'with_link' && !tx.productUrl) return false;
      if (selectedCategory && tx.categoryId !== selectedCategory) return false;
      if (!q) return true;
      const cat = getCategoryMeta(tx.categoryId).label;
      const haystack = normalizeText(
        `${tx.title} ${tx.merchant ?? ''} ${cat} ${tx.paymentMethod} ${tx.ownerName} ${tx.productUrl ?? ''}`,
      );
      return haystack.includes(q);
    });
  }, [transactions, filter, selectedCategory, searchQuery]);

  const sumTotal = useMemo(
    () => filtered.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0),
    [filtered],
  );

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: palette.bgSurface,
            borderColor: searchFocused ? palette.borderStrong : palette.borderSubtle,
          },
        ]}>
        <Search size={17} color={palette.textSecondary} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          placeholder="Buscar item, categoria ou pessoa..."
          placeholderTextColor={palette.textMuted}
          style={[styles.searchInput, { color: palette.textPrimary }]}
        />
        {searchQuery ? (
          <PressableScale onPress={() => setSearchQuery('')}>
            <X size={16} color={palette.textSecondary} />
          </PressableScale>
        ) : null}
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { id: 'all', label: 'Tudo' },
            { id: 'expense', label: 'Saídas' },
            { id: 'income', label: 'Entradas' },
            { id: 'with_link', label: 'Com link' },
          ] as const
        ).map((f) => {
          const active = filter === f.id;
          return (
            <PressableScale
              key={f.id}
              onPress={() => onChangeFilter(f.id)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? FAMILY_GREEN_FILL : palette.bgSurface,
                  borderColor: active ? FAMILY_GREEN_FILL : palette.borderSubtle,
                },
              ]}>
              {f.id === 'with_link' ? (
                <Link2 size={12} color={active ? '#FFFFFF' : palette.textSecondary} />
              ) : null}
              <Text
                style={[
                  styles.filterText,
                  { color: active ? '#FFFFFF' : palette.textPrimary },
                ]}>
                {f.label}
              </Text>
            </PressableScale>
          );
        })}

        {selectedCategory ? (
          <PressableScale
            onPress={onClearCategory}
            style={[
              styles.filterChip,
              {
                backgroundColor: palette.brandCoralSoft,
                borderColor: palette.brandCoralSoft,
              },
            ]}>
            <Text style={[styles.filterText, { color: palette.brandCoralText }]}>
              {getCategoryMeta(selectedCategory).label} ✕
            </Text>
          </PressableScale>
        ) : null}
      </View>

      <View style={styles.summaryRow}>
        <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
          {pluralizePt(filtered.length, 'lançamento', 'lançamentos')}
        </Text>
        <Text
          style={[
            styles.summaryVal,
            { color: sumTotal >= 0 ? greenInk : palette.brandCoralText },
          ]}>
          {formatBRL(sumTotal)}
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyCopy, { color: palette.textSecondary }]}>
              Nenhum lançamento
            </Text>
          </View>
        ) : (
          filtered.map((tx, idx) => (
            <TransactionRow
              key={`${tx.ownerUid}_${tx.originalTxId}`}
              transaction={tx}
              showDivider={idx < filtered.length - 1}
              onPress={() => onPressTransaction(tx)}
              ownerBadge={{
                name: currentUid === tx.ownerUid ? `${tx.ownerName} (você)` : tx.ownerName,
                color: memberColorMap.get(tx.ownerUid) ?? '#38BDF8',
              }}
            />
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  searchBar: {
    height: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.medium,
    fontSize: 16,
    paddingVertical: 0,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  filterText: { fontFamily: FontFamily.bold, fontSize: 12 },
  summaryRow: {
    paddingHorizontal: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  summaryVal: { fontFamily: FontFamily.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  card: { borderRadius: Radii.lg, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  emptyBox: { paddingVertical: 20, alignItems: 'center' },
  emptyCopy: { fontFamily: FontFamily.medium, fontSize: 13 },
});
