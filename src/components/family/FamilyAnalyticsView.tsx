import { Pencil } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { DonutChart } from '@/components/DonutChart';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { FamilyDashboardMetrics } from '@/services/familyCalculations';
import type { CategoryId } from '@/types/finance';
import { formatBRL, formatPercent, pluralizePt } from '@/utils/formatters';

interface FamilyAnalyticsViewProps {
  familyMetrics: FamilyDashboardMetrics;
  selectedMemberUid: string | 'all';
  activeScopeName: string;
  currentUid: string | null;
  onSelectMember: (uid: string | 'all') => void;
  onOpenCategoryHistory: (categoryId: CategoryId) => void;
}

export function FamilyAnalyticsView({
  familyMetrics,
  selectedMemberUid,
  activeScopeName,
  currentUid,
  onSelectMember,
  onOpenCategoryHistory,
}: FamilyAnalyticsViewProps) {
  const { palette, snapshot, setMonthlyLimit } = useFinance();
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitDraft, setLimitDraft] = useState(String(snapshot.preferences.monthlyLimit));

  const metrics = familyMetrics.scopedMetrics;
  const maxFlow = Math.max(metrics.incomeTotal, metrics.expenseTotal, 1);

  const canEditOwnLimit =
    selectedMemberUid === currentUid ||
    (selectedMemberUid === 'all' && familyMetrics.memberSummaries.length <= 1);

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

  const saveLimit = () => {
    const num = Number(limitDraft.replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) {
      setMonthlyLimit(Math.round(num * 100) / 100);
    }
    setEditingLimit(false);
  };

  return (
    <View style={styles.container}>
      {/* Entradas vs Saídas */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          FLUXO DO PERÍODO ({activeScopeName.toUpperCase()})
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

      {/* Comparativo por Pessoa */}
      {familyMetrics.memberSummaries.length > 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              COMPARATIVO ENTRE MEMBROS
            </Text>
            <Text style={[styles.helper, { color: palette.textMuted }]}>Toque para focar</Text>
          </View>

          {familyMetrics.memberSummaries.map((m) => {
            const isSelected = selectedMemberUid === m.uid;
            const isSelf = currentUid === m.uid;
            return (
              <PressableScale
                key={m.uid}
                onPress={() => onSelectMember(isSelected ? 'all' : m.uid)}
                style={[
                  styles.memberCompRow,
                  isSelected && { backgroundColor: palette.brandGreenSoft, borderRadius: Radii.md, paddingHorizontal: 8 },
                ]}>
                <View style={styles.flowMeta}>
                  <View style={styles.catLeft}>
                    <View style={[styles.catDot, { backgroundColor: m.accentColor }]} />
                    <Text style={[styles.flowLabel, { color: palette.textPrimary }]}>
                      {m.name}
                      {isSelf ? ' (você)' : ''}
                    </Text>
                  </View>
                  <Text style={[styles.helper, { color: palette.textSecondary }]}>
                    {m.expenseSharePct}% dos gastos
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: palette.bgSubtle }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.max(m.expenseTotal > 0 ? 4 : 0, m.expenseSharePct)}%`,
                        backgroundColor: m.accentColor,
                      },
                    ]}
                  />
                </View>
                <View style={styles.flowMeta}>
                  <Text style={[styles.helper, { color: palette.brandGreenText }]}>
                    +{formatBRL(m.incomeTotal)}
                  </Text>
                  <Text style={[styles.helper, { color: palette.brandCoralText }]}>
                    -{formatBRL(m.expenseTotal)}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      ) : null}

      {/* Meta de Limite Mensal */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
            {selectedMemberUid === 'all'
              ? 'LIMITE MENSAL COMBINADO'
              : `LIMITE MENSAL • ${activeScopeName.toUpperCase()}`}
          </Text>
          {canEditOwnLimit ? (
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
          ) : null}
        </View>

        {editingLimit && canEditOwnLimit ? (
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
            {familyMetrics.combinedMonthlyLimit > 0
              ? formatBRL(familyMetrics.combinedMonthlyLimit)
              : 'Sem limite definido'}
          </Text>
        )}

        <Text style={[styles.helper, { color: palette.textSecondary }]}>
          {familyMetrics.combinedMonthlyLimit > 0
            ? `Uso atual: ${metrics.limitUsedPct}% (${formatBRL(metrics.expenseTotal)} gastos)`
            : `Total gasto no período: ${formatBRL(metrics.expenseTotal)}`}
        </Text>
      </View>

      {/* Distribuição por Categoria */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          DISTRIBUIÇÃO POR CATEGORIA ({activeScopeName.toUpperCase()})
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
            onPress={() => onOpenCategoryHistory(c.categoryId)}
            style={styles.merchantRow}>
            <View style={styles.catLeft}>
              <View style={[styles.catDot, { backgroundColor: c.color }]} />
              <Text style={[styles.merchantName, { color: palette.textPrimary }]}>{c.label}</Text>
            </View>
            <Text style={[styles.merchantVal, { color: palette.textPrimary }]}>
              {formatBRL(c.amount)} ({formatPercent(c.percentage)})
            </Text>
          </PressableScale>
        ))}
      </View>

      {/* Onde Mais Gastaram */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          ONDE MAIS GASTARAM ({activeScopeName.toUpperCase()})
        </Text>
        {topMerchants.length === 0 ? (
          <Text style={[styles.helper, { color: palette.textSecondary }]}>
            Sem gastos registrados neste período.
          </Text>
        ) : (
          topMerchants.map((m) => (
            <View key={m.name} style={styles.merchantRow}>
              <View>
                <Text style={[styles.merchantName, { color: palette.textPrimary }]}>{m.name}</Text>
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
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 18, gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  flowRow: { gap: 6 },
  memberCompRow: { gap: 5, paddingVertical: 6 },
  flowMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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
