import { useLocalSearchParams } from 'expo-router';
import { Link2, Plus, Search, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { PressableScale } from '@/components/PressableScale';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { TransactionRow } from '@/components/TransactionRow';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import { normalizeText } from '@/services/chatParser';
import type { Transaction } from '@/types/finance';
import { formatBRL, pluralizePt } from '@/utils/formatters';

type HistoryFilter = 'all' | 'income' | 'expense' | 'with_link';

export default function HistoryScreen() {
  const { palette, snapshot } = useFinance();
  const params = useLocalSearchParams<{ filter?: string; category?: string }>();

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    if (params.filter === 'income' || params.filter === 'expense') {
      setFilter(params.filter);
    }
    if (params.category) {
      setSelectedCategory(params.category);
    }
  }, [params.filter, params.category]);

  const filtered = useMemo(() => {
    const q = normalizeText(searchQuery);
    return [...snapshot.transactions]
      .sort((a, b) => {
        if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? 1 : -1;
        return a.createdAt < b.createdAt ? 1 : -1;
      })
      .filter((tx) => {
        if (filter === 'income' && tx.type !== 'income') return false;
        if (filter === 'expense' && tx.type !== 'expense') return false;
        if (filter === 'with_link' && !tx.productUrl) return false;
        if (selectedCategory && tx.categoryId !== selectedCategory) return false;
        if (!q) return true;
        const cat = getCategoryMeta(tx.categoryId).label;
        const haystack = normalizeText(
          `${tx.title} ${tx.merchant ?? ''} ${cat} ${tx.paymentMethod} ${tx.productUrl ?? ''}`,
        );
        return haystack.includes(q);
      });
  }, [snapshot.transactions, filter, selectedCategory, searchQuery]);

  const sumTotal = useMemo(
    () =>
      filtered.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0),
    [filtered],
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <AppHeader
        title="Histórico"
        rightSlot={
          <PressableScale
            onPress={() => {
              setEditingTx(null);
              setModalVisible(true);
            }}
            accessibilityLabel="Adicionar lançamento"
            style={[styles.addBtn, { backgroundColor: palette.brandGreen }]}>
            <Plus size={20} color="#FFFFFF" strokeWidth={2.3} />
          </PressableScale>
        }
      />

      <View style={styles.controlsWrap}>
        <View style={styles.maxCol}>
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
              placeholder="Buscar item, loja, categoria ou link..."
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
                  onPress={() => setFilter(f.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? palette.brandForest : palette.bgSurface,
                      borderColor: active ? palette.brandForest : palette.borderSubtle,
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
                onPress={() => setSelectedCategory(null)}
                style={[styles.filterChip, { backgroundColor: palette.brandCoralSoft, borderColor: palette.brandCoralSoft }]}>
                <Text style={[styles.filterText, { color: palette.brandCoralText }]}>
                  {getCategoryMeta(selectedCategory as never).label} ✕
                </Text>
              </PressableScale>
            ) : null}
          </View>

          <View style={styles.summaryStrip}>
            <Text style={[styles.summaryCount, { color: palette.textSecondary }]}>
              {pluralizePt(filtered.length, 'lançamento', 'lançamentos')}
            </Text>
            <Text
              style={[
                styles.summarySum,
                { color: sumTotal >= 0 ? palette.brandGreenText : palette.brandCoralText },
              ]}>
              Líquido: {formatBRL(sumTotal)}
            </Text>
          </View>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
              Nenhum lançamento encontrado
            </Text>
            <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
              Tente outro termo na busca ou registre um novo item pelo Chat Obscure Day.
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.rowCardWrap,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                borderTopLeftRadius: index === 0 ? Radii.lg : 0,
                borderTopRightRadius: index === 0 ? Radii.lg : 0,
                borderBottomLeftRadius: index === filtered.length - 1 ? Radii.lg : 0,
                borderBottomRightRadius: index === filtered.length - 1 ? Radii.lg : 0,
                borderTopWidth: index === 0 ? 1 : 0,
              },
            ]}>
            <TransactionRow
              transaction={item}
              onPress={() => {
                setEditingTx(item);
                setModalVisible(true);
              }}
              showDivider={index < filtered.length - 1}
            />
          </View>
        )}
      />

      <TransactionEditModal
        visible={modalVisible}
        transaction={editingTx}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    alignItems: 'center',
  },
  maxCol: {
    width: '100%',
    maxWidth: 520,
    gap: 10,
  },
  searchBar: {
    height: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  filterText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryCount: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  summarySum: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 28,
    maxWidth: 552,
    width: '100%',
    alignSelf: 'center',
  },
  rowCardWrap: {
    paddingHorizontal: 16,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
  emptyCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  emptySub: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    textAlign: 'center',
  },
});
