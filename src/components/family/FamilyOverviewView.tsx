import {
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  History,
  MessageSquarePlus,
  Plus,
  Wallet,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DonutChart } from '@/components/DonutChart';
import { PressableScale } from '@/components/PressableScale';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TransactionRow } from '@/components/TransactionRow';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { FamilyDashboardMetrics } from '@/services/familyCalculations';
import type { CategoryId, FamilyTransaction, TransactionType } from '@/types/finance';
import { formatBRL, formatPercent, pluralizePt } from '@/utils/formatters';

interface FamilyOverviewViewProps {
  familyMetrics: FamilyDashboardMetrics;
  selectedMemberUid: string | 'all';
  activeScopeName: string;
  currentUid: string | null;
  memberColorMap: Map<string, string>;
  onSelectMember: (uid: string | 'all') => void;
  onOpenChat: () => void;
  onOpenHistory: (type?: 'all' | 'income' | 'expense', categoryId?: CategoryId | null) => void;
  onOpenAnalytics: () => void;
  onPressTransaction: (tx: FamilyTransaction) => void;
  onOpenNewTransaction: (defaultType: TransactionType) => void;
}

export function FamilyOverviewView({
  familyMetrics,
  selectedMemberUid,
  activeScopeName,
  currentUid,
  memberColorMap,
  onSelectMember,
  onOpenChat,
  onOpenHistory,
  onOpenAnalytics,
  onPressTransaction,
  onOpenNewTransaction,
}: FamilyOverviewViewProps) {
  const { palette } = useFinance();
  const [activeTab, setActiveTab] = useState<TransactionType>('income');
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);

  const metrics = familyMetrics.scopedMetrics;
  const isIncome = activeTab === 'income';
  const mainAmount = isIncome ? metrics.incomeTotal : metrics.expenseTotal;
  const trendPct = isIncome ? metrics.incomeTrendPct : metrics.expenseTrendPct;
  const recentList = (isIncome ? metrics.filteredIncome : metrics.filteredExpense).slice(0, 5);
  const limitFillRatio = Math.min(1, Math.max(0, metrics.limitUsedPct / 100));

  return (
    <View style={styles.container}>
      <SegmentedControl value={activeTab} onChange={setActiveTab} />

      {/* Main KPI Card (Mirrors Início) */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <View style={styles.kpiTop}>
          <View style={styles.kpiLeft}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              {isIncome
                ? `TOTAL RECEBIDO (${activeScopeName.toUpperCase()})`
                : `TOTAL GASTO (${activeScopeName.toUpperCase()})`}
            </Text>
            <Text style={[styles.kpiValue, { color: palette.textPrimary }]}>
              {formatBRL(mainAmount)}
            </Text>
          </View>
          <View style={[styles.iconTile, { backgroundColor: palette.brandGreenSoft }]}>
            {isIncome ? (
              <DollarSign size={20} color={palette.brandGreenText} strokeWidth={2.2} />
            ) : (
              <Wallet size={20} color={palette.brandGreenText} strokeWidth={2.2} />
            )}
          </View>
        </View>

        <View style={styles.trendRow}>
          <View
            style={[
              styles.trendPill,
              {
                backgroundColor:
                  isIncome && trendPct >= 0
                    ? palette.brandGreenSoft
                    : palette.brandCoralSoft,
              },
            ]}>
            {trendPct >= 0 ? (
              <ArrowUpRight
                size={13}
                color={isIncome ? palette.brandGreenText : palette.brandCoralText}
                strokeWidth={2.2}
              />
            ) : (
              <ArrowDownRight
                size={13}
                color={isIncome ? palette.brandCoralText : palette.brandGreenText}
                strokeWidth={2.2}
              />
            )}
            <Text
              style={[
                styles.trendText,
                {
                  color:
                    isIncome && trendPct >= 0
                      ? palette.brandGreenText
                      : palette.brandCoralText,
                },
              ]}>
              {Math.abs(trendPct)}%
            </Text>
          </View>
          <Text style={[styles.trendSub, { color: palette.textSecondary }]}>vs mês anterior</Text>
        </View>
      </View>

      {/* Two-Column Action Cards */}
      <View style={styles.actionGrid}>
        <PressableScale
          onPress={onOpenChat}
          style={[
            styles.actionCard,
            {
              backgroundColor: isIncome ? palette.brandGreen : palette.brandCoral,
              borderColor: isIncome ? palette.brandGreen : palette.brandCoral,
            },
          ]}
          accessibilityRole="button">
          <MessageSquarePlus size={24} color="#FFFFFF" strokeWidth={2} />
          <Text style={styles.actionPrimaryTitle}>Registrar no Chat</Text>
          <Text style={styles.actionPrimarySub}>
            {isIncome ? 'Receita conjunta ou sua' : 'Ex: pizza 85 + link'}
          </Text>
        </PressableScale>

        <PressableScale
          onPress={() => onOpenHistory(isIncome ? 'income' : 'expense')}
          style={[
            styles.actionCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
          accessibilityRole="button">
          <History size={24} color={palette.textPrimary} strokeWidth={2} />
          <Text style={[styles.actionSecondaryTitle, { color: palette.textPrimary }]}>
            {isIncome ? 'Histórico de Receitas' : 'Histórico de Gastos'}
          </Text>
        </PressableScale>
      </View>

      {/* Income Tab: Saldo do Mês */}
      {isIncome ? (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <View style={styles.kpiTop}>
            <View style={styles.kpiLeft}>
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                SALDO DO MÊS ({activeScopeName.toUpperCase()})
              </Text>
              <Text
                style={[
                  styles.kpiValue,
                  {
                    color:
                      metrics.balance >= 0 ? palette.brandGreenText : palette.brandCoralText,
                  },
                ]}>
                {formatBRL(metrics.balance)}
              </Text>
            </View>
            <View style={[styles.iconTile, { backgroundColor: palette.brandGreenSoft }]}>
              <Wallet size={20} color={palette.brandGreenText} strokeWidth={2.2} />
            </View>
          </View>
          <Text style={[styles.helperCopy, { color: palette.textSecondary }]}>
            Saldo considerando entradas ({formatBRL(metrics.incomeTotal)}) e saídas ({formatBRL(metrics.expenseTotal)}) em {activeScopeName}
          </Text>
        </View>
      ) : null}

      {/* Per-Member Individual Breakdown Card */}
      {familyMetrics.memberSummaries.length > 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              CADA PESSOA SEPARADO
            </Text>
            <Text style={[styles.tapHint, { color: palette.textMuted }]}>
              {selectedMemberUid === 'all' ? 'Toque para filtrar' : 'Toque para ver juntos'}
            </Text>
          </View>

          <View style={styles.membersList}>
            {familyMetrics.memberSummaries.map((m, idx) => {
              const isSelf = currentUid === m.uid;
              const isSelected = selectedMemberUid === m.uid;
              return (
                <PressableScale
                  key={m.uid}
                  onPress={() => onSelectMember(isSelected ? 'all' : m.uid)}
                  style={[
                    styles.memberRow,
                    idx < familyMetrics.memberSummaries.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: palette.borderSubtle,
                    },
                    isSelected && { backgroundColor: palette.brandGreenSoft },
                  ]}>
                  <View style={styles.memberRowTop}>
                    <View style={styles.memberIdentity}>
                      <View
                        style={[styles.memberAvatarDot, { backgroundColor: m.accentColor }]}
                      />
                      <Text style={[styles.memberName, { color: palette.textPrimary }]}>
                        {m.name}
                        {isSelf ? ' (você)' : ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.memberBalance,
                        {
                          color:
                            m.balance >= 0 ? palette.brandGreenText : palette.brandCoralText,
                        },
                      ]}>
                      Saldo {formatBRL(m.balance)}
                    </Text>
                  </View>

                  <View style={styles.memberNumbersRow}>
                    <Text style={[styles.memberNumItem, { color: palette.brandGreenText }]}>
                      +{formatBRL(m.incomeTotal)}
                    </Text>
                    <Text style={[styles.memberNumItem, { color: palette.brandCoralText }]}>
                      -{formatBRL(m.expenseTotal)}
                    </Text>
                    <Text style={[styles.memberNumItem, { color: palette.textMuted }]}>
                      {m.expenseSharePct}% gastos • {pluralizePt(m.txCount, 'item', 'itens')}
                    </Text>
                  </View>

                  {m.goalsCount > 0 || m.recurringExpenseTotal > 0 ? (
                    <Text style={[styles.memberSubMeta, { color: palette.textSecondary }]}>
                      {m.goalsCount > 0
                        ? `Metas: ${formatBRL(m.goalsTotalSaved)}/${formatBRL(m.goalsTotalTarget)}`
                        : ''}
                      {m.goalsCount > 0 && m.recurringExpenseTotal > 0 ? ' • ' : ''}
                      {m.recurringExpenseTotal > 0
                        ? `Fixos: ${formatBRL(m.recurringExpenseTotal)}/mês`
                        : ''}
                    </Text>
                  ) : null}
                </PressableScale>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Recent Transactions Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
            {isIncome
              ? `RECEITAS RECENTES (${activeScopeName.toUpperCase()})`
              : `ÚLTIMAS TRANSAÇÕES (${activeScopeName.toUpperCase()})`}
          </Text>
          <PressableScale onPress={() => onOpenHistory(isIncome ? 'income' : 'expense')}>
            <Text style={[styles.seeAllText, { color: palette.textPrimary }]}>Ver todas</Text>
          </PressableScale>
        </View>

        {recentList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyCopy, { color: palette.textSecondary }]}>
              Nenhum lançamento neste período ainda.
            </Text>
            <PressableScale
              onPress={onOpenChat}
              style={[styles.emptyCta, { backgroundColor: palette.brandGreenSoft }]}>
              <Text style={[styles.emptyCtaText, { color: palette.brandGreenText }]}>
                Registrar pelo Chat IA
              </Text>
            </PressableScale>
          </View>
        ) : (
          recentList.map((tx, idx) => (
            <TransactionRow
              key={`${tx.ownerUid}_${tx.originalTxId}`}
              transaction={tx}
              onPress={() => onPressTransaction(tx)}
              showDivider={idx < recentList.length - 1}
              ownerBadge={{
                name: currentUid === tx.ownerUid ? `${tx.ownerName} (você)` : tx.ownerName,
                color: memberColorMap.get(tx.ownerUid) ?? '#38BDF8',
              }}
            />
          ))
        )}

        <PressableScale
          onPress={() => onOpenNewTransaction(activeTab)}
          style={[styles.manualAddRow, { borderTopColor: palette.borderSubtle }]}>
          <Plus size={15} color={palette.brandGreenText} strokeWidth={2.2} />
          <Text style={[styles.manualAddText, { color: palette.brandGreenText }]}>
            Ou adicionar manualmente
          </Text>
        </PressableScale>
      </View>

      {/* Expense Tab: Limite de Gastos + Gastos por Categoria */}
      {!isIncome ? (
        <>
          <View
            style={[
              styles.card,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                LIMITE DE GASTOS ({activeScopeName.toUpperCase()})
              </Text>
              {familyMetrics.combinedMonthlyLimit > 0 ? (
                <View style={[styles.pctBadge, { backgroundColor: palette.bgSubtle }]}>
                  <Text style={[styles.pctBadgeText, { color: palette.textPrimary }]}>
                    {metrics.limitUsedPct}%
                  </Text>
                </View>
              ) : (
                <PressableScale onPress={onOpenAnalytics}>
                  <Text style={[styles.seeAllText, { color: palette.textPrimary }]}>Definir</Text>
                </PressableScale>
              )}
            </View>

            {familyMetrics.combinedMonthlyLimit > 0 ? (
              <>
                <View style={[styles.limitTrack, { backgroundColor: palette.bgSubtle }]}>
                  <View
                    style={[
                      styles.limitFill,
                      {
                        width: `${Math.round(limitFillRatio * 100)}%`,
                        backgroundColor:
                          metrics.limitUsedPct > 100 ? palette.brandForest : palette.brandGreen,
                      },
                    ]}
                  />
                </View>

                <View style={styles.limitRow}>
                  <View>
                    <Text style={[styles.limitCaption, { color: palette.textSecondary }]}>
                      Utilizado
                    </Text>
                    <Text style={[styles.limitNumber, { color: palette.textPrimary }]}>
                      {formatBRL(metrics.expenseTotal)}
                    </Text>
                  </View>
                  <View style={styles.alignRight}>
                    <Text style={[styles.limitCaption, { color: palette.textSecondary }]}>
                      Disponível
                    </Text>
                    <Text
                      style={[
                        styles.limitNumber,
                        {
                          color:
                            metrics.limitAvailable >= 0
                              ? palette.brandGreenText
                              : palette.brandCoralText,
                        },
                      ]}>
                      {formatBRL(metrics.limitAvailable)}
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <Text style={[styles.helperCopy, { color: palette.textSecondary }]}>
                Nenhum limite mensal definido ainda. Toque em Definir para acompanhar o orçamento conjunto ou individual.
              </Text>
            )}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              GASTOS POR CATEGORIA ({activeScopeName.toUpperCase()})
            </Text>

            <View style={styles.donutContainer}>
              <DonutChart
                items={metrics.categoryBreakdown}
                total={metrics.expenseTotal}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
              />
            </View>

            <Text style={[styles.helperCopy, { color: palette.textSecondary }]}>
              Toque nas categorias para ver detalhes ou filtrar
            </Text>

            <View style={styles.catList}>
              {metrics.categoryBreakdown.map((item) => {
                const isSelected = selectedCategoryId === item.categoryId;
                return (
                  <PressableScale
                    key={item.categoryId}
                    onPress={() => {
                      if (isSelected) {
                        onOpenHistory('expense', item.categoryId);
                      } else {
                        setSelectedCategoryId(item.categoryId);
                      }
                    }}
                    style={[
                      styles.catItem,
                      isSelected && {
                        backgroundColor: palette.bgSubtle,
                        borderRadius: Radii.md,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                      },
                    ]}>
                    <View style={styles.catItemTop}>
                      <View style={[styles.catBadge, { backgroundColor: item.color }]}>
                        <Text style={styles.catBadgeText}>{item.label}</Text>
                      </View>
                      <Text style={[styles.catAmount, { color: palette.textPrimary }]}>
                        {formatBRL(item.amount)}{' '}
                        <Text style={{ color: palette.textSecondary }}>
                          ({formatPercent(item.percentage)})
                        </Text>
                      </Text>
                    </View>
                    <View style={[styles.catBarTrack, { backgroundColor: palette.bgSubtle }]}>
                      <View
                        style={[
                          styles.catBarFill,
                          {
                            width: `${Math.max(4, Math.min(100, item.percentage))}%`,
                            backgroundColor: item.color,
                          },
                        ]}
                      />
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 18, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  tapHint: { fontFamily: FontFamily.medium, fontSize: 11 },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  kpiLeft: { flex: 1, gap: 4 },
  kpiValue: {
    fontFamily: FontFamily.extraBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  trendText: { fontFamily: FontFamily.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  trendSub: { fontFamily: FontFamily.medium, fontSize: 12 },
  actionGrid: { flexDirection: 'row', gap: 12 },
  actionCard: {
    flex: 1,
    minHeight: 112,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    justifyContent: 'center',
    gap: 6,
  },
  actionPrimaryTitle: { fontFamily: FontFamily.bold, fontSize: 15, color: '#FFFFFF' },
  actionPrimarySub: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
  },
  actionSecondaryTitle: { fontFamily: FontFamily.bold, fontSize: 15, lineHeight: 20 },
  helperCopy: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 17 },
  membersList: { gap: 4 },
  memberRow: { paddingVertical: 10, paddingHorizontal: 10, borderRadius: Radii.md, gap: 4 },
  memberRowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  memberIdentity: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memberAvatarDot: { width: 10, height: 10, borderRadius: Radii.pill },
  memberName: { fontFamily: FontFamily.bold, fontSize: 14 },
  memberBalance: { fontFamily: FontFamily.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  memberNumbersRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingLeft: 18 },
  memberNumItem: { fontFamily: FontFamily.semiBold, fontSize: 12, fontVariant: ['tabular-nums'] },
  memberSubMeta: { fontFamily: FontFamily.medium, fontSize: 11, paddingLeft: 18 },
  seeAllText: { fontFamily: FontFamily.semiBold, fontSize: 13 },
  emptyBox: { paddingVertical: 14, alignItems: 'center', gap: 10 },
  emptyCopy: { fontFamily: FontFamily.medium, fontSize: 13, textAlign: 'center' },
  emptyCta: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: Radii.pill },
  emptyCtaText: { fontFamily: FontFamily.bold, fontSize: 12 },
  manualAddRow: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  manualAddText: { fontFamily: FontFamily.bold, fontSize: 13 },
  pctBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radii.pill },
  pctBadgeText: { fontFamily: FontFamily.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  limitTrack: { height: 10, borderRadius: Radii.pill, overflow: 'hidden' },
  limitFill: { height: '100%', borderRadius: Radii.pill },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  alignRight: { alignItems: 'flex-end' },
  limitCaption: { fontFamily: FontFamily.medium, fontSize: 12 },
  limitNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  donutContainer: { alignItems: 'center', paddingVertical: 4 },
  catList: { gap: 10 },
  catItem: { gap: 6 },
  catItemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radii.pill },
  catBadgeText: { fontFamily: FontFamily.bold, fontSize: 11, color: '#FFFFFF' },
  catAmount: { fontFamily: FontFamily.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  catBarTrack: { height: 6, borderRadius: Radii.pill, overflow: 'hidden' },
  catBarFill: { height: '100%', borderRadius: Radii.pill },
});
