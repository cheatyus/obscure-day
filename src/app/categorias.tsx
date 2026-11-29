import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { SubPageHeader } from '@/components/SubPageHeader';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { CATEGORY_LIST } from '@/data/categories';
import { formatBRL, pluralizePt } from '@/utils/formatters';

export default function CategoriasScreen() {
  const { palette, snapshot } = useFinance();

  const stats = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const tx of snapshot.transactions) {
      const cur = map.get(tx.categoryId) ?? { total: 0, count: 0 };
      cur.total += tx.amount;
      cur.count += 1;
      map.set(tx.categoryId, cur);
    }
    return map;
  }, [snapshot.transactions]);

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Categorias" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          {CATEGORY_LIST.map((cat) => {
            const info = stats.get(cat.id) ?? { total: 0, count: 0 };
            return (
              <PressableScale
                key={cat.id}
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/history',
                    params: { category: cat.id },
                  })
                }
                style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
                <View style={styles.left}>
                  <View style={[styles.pill, { backgroundColor: cat.color }]}>
                    <Text style={styles.pillText}>{cat.label}</Text>
                  </View>
                  <Text style={[styles.countText, { color: palette.textSecondary }]}>
                    {pluralizePt(info.count, 'lançamento', 'lançamentos')}
                  </Text>
                </View>

                <View style={styles.right}>
                  <Text style={[styles.amount, { color: palette.textPrimary }]}>
                    {formatBRL(info.total)}
                  </Text>
                  <ChevronRight size={17} color={palette.textSecondary} />
                </View>
              </PressableScale>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32, alignItems: 'center' },
  maxCol: { width: '100%', maxWidth: 520, gap: 10 },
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
