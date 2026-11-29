import { router } from 'expo-router';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  DollarSign,
  History,
  MessageSquarePlus,
  Plus,
  Wallet,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { DonutChart } from '@/components/DonutChart';
import { PressableScale } from '@/components/PressableScale';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { TransactionRow } from '@/components/TransactionRow';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { computeDashboardMetrics } from '@/services/financeCalculations';
import type { CategoryId, PeriodFilter, Transaction, TransactionType } from '@/types/finance';
import { formatBRL, formatPercent } from '@/utils/formatters';

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  this_month: 'Este mês',
  last_month: 'Mês anterior',
  last_3_months: 'Últimos 3 meses',
  all: 'Todo o período',
};

export default function OverviewScreen() {
  const { palette, snapshot, period, setPeriod } = useFinance();
  const [activeTab, setActiveTab] = useState<TransactionType>('income');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        snapshot.transactions,
        period,
        snapshot.preferences.monthlyLimit,
      ),
    [snapshot.transactions, period, snapshot.preferences.monthlyLimit],
  );

  const isIncome = activeTab === 'income';
  const mainAmount = isIncome ? metrics.incomeTotal : metrics.expenseTotal;
  const trendPct = isIncome ? metrics.incomeTrendPct : metrics.expenseTrendPct;
  const recentList = (isIncome ? metrics.filteredIncome : metrics.filteredExpense).slice(0, 5);
  const limitFillRatio = Math.min(1, Math.max(0, metrics.limitUsedPct / 100));

  const openEditor = (tx: Transaction | null) => {
    setEditingTx(tx);
    setModalVisible(true);
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <AppHeader />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.maxColumn}>
          <SegmentedControl value={activeTab} onChange={setActiveTab} />

          {/* Period Dropdown Pill */}
          <View style={styles.periodWrap}>
            <PressableScale
              onPress={() => setPeriodMenuOpen((o) => !o)}
              style={[
                styles.periodPill,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Filtrar período: ${PERIOD_LABELS[period]}`}>
              <Calendar size={16} color={palette.textSecondary} strokeWidth={2} />
              <Text style={[styles.periodText, { color: palette.textPrimary }]}>
                {PERIOD_LABELS[period]}
              </Text>
              <ChevronDown size={15} color={palette.textSecondary} strokeWidth={2} />
            </PressableScale>

            {periodMenuOpen ? (
              <View
                style={[
                  styles.periodDropdown,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                  },
                ]}>
                {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((key) => {
                  const selected = key === period;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => {
                        setPeriod(key);
                        setPeriodMenuOpen(false);
                      }}
                      style={[
                        styles.periodOption,
                        selected && { backgroundColor: palette.brandGreenSoft },
                      ]}>
                      <Text
                        style={[
                          styles.periodOptionText,
                          {
                            color: selected ? palette.brandGreenText : palette.textPrimary,
                            fontFamily: selected ? FontFamily.bold : FontFamily.medium,
                          },
                        ]}>
                        {PERIOD_LABELS[key]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {/* Main KPI Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
              },
            ]}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiLeft}>
                <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                  {isIncome ? 'TOTAL RECEBIDO' : 'TOTAL GASTO'}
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
              <Text style={[styles.trendSub, { color: palette.textSecondary }]}>
                vs mês anterior
              </Text>
            </View>
          </View>

          {/* Two-Column Action Cards */}
          <View style={styles.actionGrid}>
            <PressableScale
              onPress={() => router.push('/(tabs)/chat')}
              style={[
                styles.actionCard,
                {
                  backgroundColor: isIncome ? palette.brandGreen : palette.brandCoral,
                  borderColor: isIncome ? palette.brandGreen : palette.brandCoral,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Registrar no Chat Obscure Day">
              <MessageSquarePlus size={24} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.actionPrimaryTitle}>Registrar no Chat</Text>
              <Text style={styles.actionPrimarySub}>
                {isIncome ? 'Escreva sua receita' : 'Ex: camiseta 200 + link'}
              </Text>
            </PressableScale>

            <PressableScale
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/history',
                  params: { filter: isIncome ? 'income' : 'expense' },
                })
              }
              style={[
                styles.actionCard,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                },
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
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                },
              ]}>
              <View style={styles.kpiTop}>
                <View style={styles.kpiLeft}>
                  <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                    SALDO DO MÊS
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
                Saldo considerando todas as receitas e gastos do período
              </Text>
            </View>
          ) : null}

          {/* Recent Transactions Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
              },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                {isIncome ? 'RECEITAS RECENTES' : 'ÚLTIMAS TRANSAÇÕES'}
              </Text>
              <PressableScale
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/history',
                    params: { filter: isIncome ? 'income' : 'expense' },
                  })
                }>
                <Text style={[styles.seeAllText, { color: palette.textPrimary }]}>Ver todas</Text>
              </PressableScale>
            </View>

            {recentList.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyCopy, { color: palette.textSecondary }]}>
                  Nenhum lançamento neste período ainda.
                </Text>
                <PressableScale
                  onPress={() => router.push('/(tabs)/chat')}
                  style={[styles.emptyCta, { backgroundColor: palette.brandGreenSoft }]}>
                  <Text style={[styles.emptyCtaText, { color: palette.brandGreenText }]}>
                    Registrar pelo Chat IA
                  </Text>
                </PressableScale>
              </View>
            ) : (
              recentList.map((tx, idx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  onPress={() => openEditor(tx)}
                  showDivider={idx < recentList.length - 1}
                />
              ))
            )}

            <PressableScale
              onPress={() => openEditor(null)}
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
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                  },
                ]}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                    LIMITE DE GASTOS
                  </Text>
                  {snapshot.preferences.monthlyLimit > 0 ? (
                    <View style={[styles.pctBadge, { backgroundColor: palette.bgSubtle }]}>
                      <Text style={[styles.pctBadgeText, { color: palette.textPrimary }]}>
                        {metrics.limitUsedPct}%
                      </Text>
                    </View>
                  ) : (
                    <PressableScale onPress={() => router.push('/(tabs)/analytics')}>
                      <Text style={[styles.seeAllText, { color: palette.textPrimary }]}>Definir</Text>
                    </PressableScale>
                  )}
                </View>

                {snapshot.preferences.monthlyLimit > 0 ? (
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
                    Nenhum limite mensal definido ainda. Toque em Definir para acompanhar o quanto falta no mês.
                  </Text>
                )}
              </View>

              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                  },
                ]}>
                <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                  GASTOS POR CATEGORIA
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
                  Toque nas categorias para ver detalhes
                </Text>

                <View style={styles.catList}>
                  {metrics.categoryBreakdown.map((item) => {
                    const isSelected = selectedCategoryId === item.categoryId;
                    return (
                      <PressableScale
                        key={item.categoryId}
                        onPress={() =>
                          setSelectedCategoryId(isSelected ? null : item.categoryId)
                        }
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
      </ScrollView>

      <TransactionEditModal
        visible={modalVisible}
        transaction={editingTx}
        defaultType={activeTab}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    alignItems: 'center',
  },
  maxColumn: {
    width: '100%',
    maxWidth: 520,
    gap: 14,
  },
  periodWrap: {
    alignSelf: 'flex-start',
    position: 'relative',
    zIndex: 20,
  },
  periodPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  periodText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  periodDropdown: {
    position: 'absolute',
    top: 46,
    left: 0,
    minWidth: 184,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 6,
    gap: 2,
    elevation: 6,
  },
  periodOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.sm,
  },
  periodOptionText: {
    fontSize: 13,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 18,
    gap: 10,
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
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  kpiLeft: {
    flex: 1,
    gap: 4,
  },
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
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  trendText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  trendSub: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    minHeight: 112,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionPrimaryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  actionPrimarySub: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: 'rgba(255,255,255,0.88)',
    textAlign: 'center',
  },
  actionSecondaryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    textAlign: 'center',
  },
  helperCopy: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
  },
  seeAllText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  emptyBox: {
    paddingVertical: 14,
    alignItems: 'center',
    gap: 10,
  },
  emptyCopy: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  emptyCta: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  emptyCtaText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  manualAddRow: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  manualAddText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  pctBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  pctBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  limitTrack: {
    height: 10,
    borderRadius: Radii.pill,
    overflow: 'hidden',
  },
  limitFill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
  limitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  limitCaption: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  limitNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  donutContainer: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  catList: {
    gap: 12,
    marginTop: 4,
  },
  catItem: {
    gap: 6,
  },
  catItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  catBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  catAmount: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  catBarTrack: {
    height: 6,
    borderRadius: Radii.pill,
    overflow: 'hidden',
  },
  catBarFill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
});
