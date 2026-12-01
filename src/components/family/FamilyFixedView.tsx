import { Check, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import type { FamilyRecurringItem, TransactionType } from '@/types/finance';
import { formatBRL, formatSignedBRL, pluralizePt } from '@/utils/formatters';

interface FamilyFixedViewProps {
  items: FamilyRecurringItem[];
  totalExpense: number;
  totalIncome: number;
  activeScopeName: string;
  currentUid: string | null;
  memberColorMap: Map<string, string>;
}

export function FamilyFixedView({
  items,
  totalExpense,
  totalIncome,
  activeScopeName,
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
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          COMPROMISSO MENSAL FIXO ({activeScopeName.toUpperCase()})
        </Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCol}>
            <Text style={[styles.miniLabel, { color: palette.textSecondary }]}>Gastos fixos</Text>
            <Text style={[styles.heroVal, { color: palette.brandCoralText }]}>
              {formatBRL(totalExpense)}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={[styles.miniLabel, { color: palette.textSecondary }]}>Receitas fixas</Text>
            <Text style={[styles.heroVal, { color: palette.brandGreenText }]}>
              {formatBRL(totalIncome)}
            </Text>
          </View>
        </View>
        <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
          {pluralizePt(items.length, 'item fixo cadastrado', 'itens fixos cadastrados')}. Os seus itens podem ser editados ou lançados hoje aqui mesmo e já aparecem para a família.
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          ADICIONAR SEU ITEM FIXO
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
                        ? palette.brandGreen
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
                width: 80,
                color: palette.textPrimary,
                backgroundColor: palette.bgCanvas,
                borderColor: palette.borderSubtle,
              },
            ]}
          />
          <PressableScale
            onPress={handleAdd}
            accessibilityLabel="Adicionar item fixo"
            style={[styles.addBtn, { backgroundColor: palette.brandGreen }]}>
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
            Nenhum gasto ou receita fixa sincronizada neste escopo ainda.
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
                  <View style={styles.titleRow}>
                    <Text style={[styles.itemTitle, { color: palette.textPrimary }]}>
                      {item.title}
                    </Text>
                  </View>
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
                          ? palette.brandGreenText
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
                          <Check size={13} color={palette.brandGreenText} />
                        ) : null}
                        <Text style={[styles.launchText, { color: palette.brandGreenText }]}>
                          {justLaunched ? 'Lançado!' : 'Lançar hoje'}
                        </Text>
                      </PressableScale>
                      <PressableScale
                        onPress={() => deleteRecurringItem(item.originalRecurringId)}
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
                              ? palette.brandGreenText
                              : palette.textSecondary,
                          },
                        ]}>
                        {item.active ? 'Ativo' : 'Pausado'}
                      </Text>
                    </View>
                    <Text style={[styles.subCopy, { color: palette.textMuted }]}>
                      {item.paymentMethod} • Somente leitura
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
  subCopy: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 17 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  typeBtnText: { fontFamily: FontFamily.bold, fontSize: 13 },
  row2: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1, minWidth: 0 },
  input: {
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  addBtn: {
    width: 44,
    height: 44,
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
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
  itemFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 },
  footerBtns: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  launchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  launchText: { fontFamily: FontFamily.bold, fontSize: 12 },
  delBtn: {
    width: 36,
    height: 36,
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
