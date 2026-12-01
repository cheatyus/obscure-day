import { Check, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { FAMILY_GREEN_FILL, getFamilyGreenInk } from '@/components/family/familyTheme';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import type { FamilyRecurringItem, TransactionType } from '@/types/finance';
import { formatBRL, formatSignedBRL } from '@/utils/formatters';

interface FamilyFixedViewProps {
  items: FamilyRecurringItem[];
  totalExpense: number;
  totalIncome: number;
  currentUid: string | null;
  memberColorMap: Map<string, string>;
}

export function FamilyFixedView({
  items,
  totalExpense,
  totalIncome,
  currentUid,
  memberColorMap,
}: FamilyFixedViewProps) {
  const {
    palette,
    addRecurringItem,
    toggleRecurringItem,
    deleteRecurringItem,
    applyRecurringNow,
  } = useFinance();
  const greenInk = getFamilyGreenInk(palette);
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [dayText, setDayText] = useState('5');
  const [type, setType] = useState<TransactionType>('expense');
  const [launchedId, setLaunchedId] = useState<string | null>(null);

  const handleAdd = () => {
    const clean = title.trim();
    const num = Number(amountText.replace(/\./g, '').replace(',', '.'));
    const day = Math.min(31, Math.max(1, Number(dayText) || 5));
    if (!clean || !Number.isFinite(num) || num <= 0) return;
    addRecurringItem({
      type,
      title: clean,
      amount: Math.round(num * 100) / 100,
      categoryId: type === 'income' ? 'salario' : 'moradia',
      dayOfMonth: day,
      paymentMethod: 'Pix',
      active: true,
    });
    setTitle('');
    setAmountText('');
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>FIXOS DO MÊS</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCol}>
            <Text style={[styles.miniLabel, { color: palette.textSecondary }]}>Gastos</Text>
            <Text style={[styles.heroVal, { color: palette.brandCoralText }]}>
              {formatBRL(totalExpense)}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={[styles.miniLabel, { color: palette.textSecondary }]}>Receitas</Text>
            <Text style={[styles.heroVal, { color: greenInk }]}>
              {formatBRL(totalIncome)}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          NOVO ITEM FIXO
        </Text>
        <View style={styles.typeRow}>
          {(['expense', 'income'] as const).map((t) => {
            const active = type === t;
            return (
              <PressableScale
                key={t}
                onPress={() => setType(t)}
                style={[
                  styles.typeBtn,
                  {
                    backgroundColor: active
                      ? t === 'income'
                        ? FAMILY_GREEN_FILL
                        : palette.brandCoral
                      : palette.bgSubtle,
                  },
                ]}>
                <Text
                  style={[
                    styles.typeBtnText,
                    { color: active ? '#FFFFFF' : palette.textPrimary },
                  ]}>
                  {t === 'income' ? 'Receita Fixa' : 'Gasto Fixo'}
                </Text>
              </PressableScale>
            );
          })}
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Ex: Aluguel, Internet, Salário"
          placeholderTextColor={palette.textMuted}
          style={[
            styles.input,
            {
              color: palette.textPrimary,
              backgroundColor: palette.bgCanvas,
              borderColor: palette.borderSubtle,
            },
          ]}
        />
        <View style={styles.row2}>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="decimal-pad"
            placeholder="Valor (R$)"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              styles.flex1,
              {
                color: palette.textPrimary,
                backgroundColor: palette.bgCanvas,
                borderColor: palette.borderSubtle,
              },
            ]}
          />
          <TextInput
            value={dayText}
            onChangeText={setDayText}
            keyboardType="number-pad"
            placeholder="Dia"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                width: 76,
                color: palette.textPrimary,
                backgroundColor: palette.bgCanvas,
                borderColor: palette.borderSubtle,
              },
            ]}
          />
          <PressableScale
            onPress={handleAdd}
            accessibilityLabel="Adicionar item fixo"
            style={[styles.addBtn, { backgroundColor: FAMILY_GREEN_FILL }]}>
            <Plus size={20} color="#FFFFFF" />
          </PressableScale>
        </View>
      </View>

      {items.length === 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <Text style={[styles.subCopy, { color: palette.textSecondary, textAlign: 'center' }]}>
            Nenhum item fixo
          </Text>
        </View>
      ) : (
        items.map((item) => {
          const cat = getCategoryMeta(item.categoryId);
          const isSelf = currentUid === item.ownerUid;
          const justLaunched = launchedId === item.originalRecurringId;
          const ownerColor = memberColorMap.get(item.ownerUid) ?? '#38BDF8';
          return (
            <View
              key={`${item.ownerUid}_${item.originalRecurringId}`}
              style={[
                styles.card,
                { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
              ]}>
              <View style={styles.itemTop}>
                <View style={styles.flex1}>
                  <Text style={[styles.itemTitle, { color: palette.textPrimary }]}>
                    {item.title}
                  </Text>
                  <View style={styles.metaLine}>
                    <View style={[styles.ownerPill, { backgroundColor: palette.bgSubtle }]}>
                      <View style={[styles.ownerDot, { backgroundColor: ownerColor }]} />
                      <Text style={[styles.ownerText, { color: palette.textPrimary }]}>
                        {isSelf ? `${item.ownerName} (você)` : item.ownerName}
                      </Text>
                    </View>
                    <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                      Dia {item.dayOfMonth} • {cat.label}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.itemAmt,
                    {
                      color:
                        item.type === 'income'
                          ? greenInk
                          : palette.brandCoralText,
                    },
                  ]}>
                  {formatSignedBRL(item.amount, item.type)}
                </Text>
              </View>

              <View style={styles.itemFooter}>
                {isSelf ? (
                  <>
                    <Switch
                      value={item.active}
                      onValueChange={() => toggleRecurringItem(item.originalRecurringId)}
                      trackColor={{ false: palette.bgSubtle, true: palette.brandGreen }}
                      thumbColor="#FFFFFF"
                      {...(Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {})}
                    />
                    <View style={styles.footerBtns}>
                      <PressableScale
                        onPress={() => {
                          applyRecurringNow(item.originalRecurringId);
                          setLaunchedId(item.originalRecurringId);
                          setTimeout(() => setLaunchedId(null), 1800);
                        }}
                        style={[styles.launchBtn, { backgroundColor: palette.brandGreenSoft }]}>
                        {justLaunched ? (
                          <Check size={13} color={greenInk} />
                        ) : null}
                        <Text style={[styles.launchText, { color: greenInk }]}>
                          {justLaunched ? 'Lançado!' : 'Lançar hoje'}
                        </Text>
                      </PressableScale>
                      <PressableScale
                        onPress={() => deleteRecurringItem(item.originalRecurringId)}
                        accessibilityLabel={`Excluir ${item.title}`}
                        style={[styles.delBtn, { backgroundColor: palette.brandCoralSoft }]}>
                        <Trash2 size={15} color={palette.brandCoralText} />
                      </PressableScale>
                    </View>
                  </>
                ) : (
                  <View style={styles.partnerRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: item.active
                            ? palette.brandGreenSoft
                            : palette.bgSubtle,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color: item.active
                              ? greenInk
                              : palette.textSecondary,
                          },
                        ]}>
                        {item.active ? 'Ativo' : 'Pausado'}
                      </Text>
                    </View>
                    <Text style={[styles.subCopy, { color: palette.textMuted }]}>
                      {item.paymentMethod}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 10 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  summaryGrid: { flexDirection: 'row', gap: 12 },
  summaryCol: { flex: 1, gap: 2 },
  miniLabel: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  heroVal: { fontFamily: FontFamily.extraBold, fontSize: 22, fontVariant: ['tabular-nums'] },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 12 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: {
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  typeBtnText: { fontFamily: FontFamily.bold, fontSize: 13 },
  row2: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1, minWidth: 0 },
  input: {
    height: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 16,
  },
  addBtn: {
    width: 46,
    height: 46,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: { fontFamily: FontFamily.bold, fontSize: 15 },
  metaLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  ownerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  ownerDot: { width: 7, height: 7, borderRadius: Radii.pill },
  ownerText: { fontFamily: FontFamily.bold, fontSize: 11 },
  itemAmt: { fontFamily: FontFamily.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  footerBtns: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  launchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
  },
  launchText: { fontFamily: FontFamily.bold, fontSize: 12 },
  delBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radii.pill },
  statusText: { fontFamily: FontFamily.bold, fontSize: 11 },
});
