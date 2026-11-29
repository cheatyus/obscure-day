import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { DonutChart } from '@/components/DonutChart';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { computeDashboardMetrics } from '@/services/financeCalculations';
import type { CategoryId } from '@/types/finance';
import { formatBRL, formatPercent, pluralizePt } from '@/utils/formatters';

export default function AnalyticsScreen() {
  const { palette, snapshot, period, setMonthlyLimit } = useFinance();
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitDraft, setLimitDraft] = useState(String(snapshot.preferences.monthlyLimit));

  const metrics = useMemo(
    () => computeDashboardMetrics(snapshot.transactions, period, snapshot.preferences.monthlyLimit),
    [snapshot.transactions, period, snapshot.preferences.monthlyLimit],
  );

  const topMerchants = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number }>();
    for (const tx of metrics.filteredExpense) {
      const key = tx.merchant ?? tx.title;
      const cur = map.get(key) ?? { name: key, total: 0, count: 0 };
      cur.total += tx.amount;
      cur.count += 1;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  }, [metrics.filteredExpense]);

  const maxFlow = Math.max(metrics.incomeTotal, metrics.expenseTotal, 1);

  const saveLimit = () => {
    const num = Number(limitDraft.replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) {
      setMonthlyLimit(Math.round(num * 100) / 100);
    }
    setEditingLimit(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <AppHeader title="Análises" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.maxCol}>
          {/* Entradas vs Saídas */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              FLUXO DO PERÍODO
            </Text>

            <View style={styles.flowRow}>
              <View style={styles.flowMeta}>
                <Text style={[styles.flowLabel, { color: palette.textPrimary }]}>Entradas</Text>
                <Text style={[styles.flowVal, { color: palette.brandGreenText }]}>
                  {formatBRL(metrics.incomeTotal)}
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: palette.bgSubtle }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.round((metrics.incomeTotal / maxFlow) * 100)}%`,
                      backgroundColor: palette.brandGreen,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.flowRow}>
              <View style={styles.flowMeta}>
                <Text style={[styles.flowLabel, { color: palette.textPrimary }]}>Saídas</Text>
                <Text style={[styles.flowVal, { color: palette.brandCoralText }]}>
                  {formatBRL(metrics.expenseTotal)}
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: palette.bgSubtle }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.round((metrics.expenseTotal / maxFlow) * 100)}%`,
                      backgroundColor: palette.brandCoral,
                    },
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Limite editável */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                META DE LIMITE MENSAL
              </Text>
              <PressableScale
                onPress={() => {
                  setLimitDraft(String(snapshot.preferences.monthlyLimit));
                  setEditingLimit((v) => !v);
                }}
                style={styles.editTrigger}>
                <Pencil size={13} color={palette.brandGreenText} />
                <Text style={[styles.editTriggerText, { color: palette.brandGreenText }]}>
                  {editingLimit ? 'Cancelar' : 'Ajustar'}
                </Text>
              </PressableScale>
            </View>

            {editingLimit ? (
              <View style={styles.limitEditRow}>
                <TextInput
                  value={limitDraft}
                  onChangeText={setLimitDraft}
                  keyboardType="decimal-pad"
                  style={[
                    styles.limitInput,
                    {
                      color: palette.textPrimary,
                      backgroundColor: palette.bgCanvas,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                />
                <PressableScale
                  onPress={saveLimit}
                  style={[styles.saveLimitBtn, { backgroundColor: palette.brandGreen }]}>
                  <Text style={styles.saveLimitText}>Salvar</Text>
                </PressableScale>
              </View>
            ) : (
              <Text style={[styles.bigNumber, { color: palette.textPrimary }]}>
                {snapshot.preferences.monthlyLimit > 0
                  ? formatBRL(snapshot.preferences.monthlyLimit)
                  : 'Sem limite definido'}
              </Text>
            )}
            <Text style={[styles.helper, { color: palette.textSecondary }]}>
              {snapshot.preferences.monthlyLimit > 0
                ? `Uso atual: ${metrics.limitUsedPct}% (${formatBRL(metrics.expenseTotal)} gastos)`
                : `Total gasto no período: ${formatBRL(metrics.expenseTotal)}`}
            </Text>
          </View>

          {/* Distribuição por categoria */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              DISTRIBUIÇÃO POR CATEGORIA
            </Text>
            <View style={styles.donutWrap}>
              <DonutChart
                items={metrics.categoryBreakdown}
                total={metrics.expenseTotal}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
              />
            </View>
            {metrics.categoryBreakdown.map((c) => (
              <PressableScale
                key={c.categoryId}
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/history',
                    params: { filter: 'expense', category: c.categoryId },
                  })
                }
                style={styles.merchantRow}>
                <View style={styles.catLeft}>
                  <View style={[styles.catDot, { backgroundColor: c.color }]} />
                  <Text style={[styles.merchantName, { color: palette.textPrimary }]}>
                    {c.label}
                  </Text>
                </View>
                <Text style={[styles.merchantVal, { color: palette.textPrimary }]}>
                  {formatBRL(c.amount)} ({formatPercent(c.percentage)})
                </Text>
              </PressableScale>
            ))}
          </View>

          {/* Principais Lojas / Destinos */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              ONDE VOCÊ MAIS GASTOU
            </Text>
            {topMerchants.length === 0 ? (
              <Text style={[styles.helper, { color: palette.textSecondary }]}>
                Sem gastos registrados neste período.
              </Text>
            ) : (
              topMerchants.map((m) => (
                <View key={m.name} style={styles.merchantRow}>
                  <View>
                    <Text style={[styles.merchantName, { color: palette.textPrimary }]}>
                      {m.name}
                    </Text>
                    <Text style={[styles.helper, { color: palette.textSecondary }]}>
                      {pluralizePt(m.count, 'compra', 'compras')}
                    </Text>
                  </View>
                  <Text style={[styles.merchantVal, { color: palette.brandCoralText }]}>
                    {formatBRL(m.total)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 28, alignItems: 'center' },
  maxCol: { width: '100%', maxWidth: 520, gap: 14 },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  flowRow: { gap: 6 },
  flowMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  flowLabel: { fontFamily: FontFamily.bold, fontSize: 14 },
  flowVal: { fontFamily: FontFamily.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
  barTrack: { height: 10, borderRadius: Radii.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: Radii.pill },
  editTrigger: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 4 },
  editTriggerText: { fontFamily: FontFamily.bold, fontSize: 12 },
  bigNumber: {
    fontFamily: FontFamily.extraBold,
    fontSize: 26,
    fontVariant: ['tabular-nums'],
  },
  helper: { fontFamily: FontFamily.medium, fontSize: 12 },
  limitEditRow: { flexDirection: 'row', gap: 8 },
  limitInput: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  saveLimitBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveLimitText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#FFFFFF' },
  donutWrap: { alignItems: 'center', paddingVertical: 4 },
  merchantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  catLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catDot: { width: 10, height: 10, borderRadius: Radii.pill },
  merchantName: { fontFamily: FontFamily.bold, fontSize: 14 },
  merchantVal: { fontFamily: FontFamily.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
});
