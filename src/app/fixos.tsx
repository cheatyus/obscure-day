import { Check, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { SubPageHeader } from '@/components/SubPageHeader';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import type { TransactionType } from '@/types/finance';
import { formatBRL, formatSignedBRL } from '@/utils/formatters';

export default function FixosScreen() {
  const { palette, snapshot, addRecurringItem, toggleRecurringItem, deleteRecurringItem, applyRecurringNow } =
    useFinance();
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

  const totalFixedExpense = snapshot.recurringItems
    .filter((r) => r.active && r.type === 'expense')
    .reduce((acc, r) => acc + r.amount, 0);

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Gastos e Receitas Fixas" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>COMPROMISSO MENSAL FIXO</Text>
            <Text style={[styles.heroVal, { color: palette.textPrimary }]}>{formatBRL(totalFixedExpense)}</Text>
            <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
              Toque em &ldquo;Lançar hoje&rdquo; quando quiser registrar uma recorrência no mês atual.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>NOVO ITEM FIXO</Text>
            <View style={styles.typeRow}>
              {(['expense', 'income'] as const).map((t) => {
                const active = type === t;
                return (
                  <PressableScale
                    key={t}
                    onPress={() => setType(t)}
                    style={[
                      styles.typeBtn,
                      { backgroundColor: active ? (t === 'income' ? palette.brandGreen : palette.brandCoral) : palette.bgSubtle },
                    ]}>
                    <Text style={[styles.typeBtnText, { color: active ? '#FFFFFF' : palette.textPrimary }]}>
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
              style={[styles.input, { color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
            />
            <View style={styles.row2}>
              <TextInput
                value={amountText}
                onChangeText={setAmountText}
                keyboardType="decimal-pad"
                placeholder="Valor (R$)"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, styles.flex1, { color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
              <TextInput
                value={dayText}
                onChangeText={setDayText}
                keyboardType="number-pad"
                placeholder="Dia"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { width: 80, color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
              <PressableScale onPress={handleAdd} style={[styles.addBtn, { backgroundColor: palette.brandGreen }]}>
                <Plus size={20} color="#FFFFFF" />
              </PressableScale>
            </View>
          </View>

          {snapshot.recurringItems.map((item) => {
            const cat = getCategoryMeta(item.categoryId);
            const justLaunched = launchedId === item.id;
            return (
              <View
                key={item.id}
                style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
                <View style={styles.itemTop}>
                  <View style={styles.flex1}>
                    <Text style={[styles.itemTitle, { color: palette.textPrimary }]}>{item.title}</Text>
                    <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                      Todo dia {item.dayOfMonth} • {cat.label} • {item.paymentMethod}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.itemAmt,
                      { color: item.type === 'income' ? palette.brandGreenText : palette.brandCoralText },
                    ]}>
                    {formatSignedBRL(item.amount, item.type)}
                  </Text>
                </View>

                <View style={styles.itemFooter}>
                  <Switch
                    value={item.active}
                    onValueChange={() => toggleRecurringItem(item.id)}
                    trackColor={{ false: palette.bgSubtle, true: palette.brandGreen }}
                    thumbColor="#FFFFFF"
                    {...(Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {})}
                  />
                  <View style={styles.footerBtns}>
                    <PressableScale
                      onPress={() => {
                        applyRecurringNow(item.id);
                        setLaunchedId(item.id);
                        setTimeout(() => setLaunchedId(null), 1800);
                      }}
                      style={[styles.launchBtn, { backgroundColor: palette.brandGreenSoft }]}>
                      {justLaunched ? <Check size={13} color={palette.brandGreenText} /> : null}
                      <Text style={[styles.launchText, { color: palette.brandGreenText }]}>
                        {justLaunched ? 'Lançado!' : 'Lançar hoje'}
                      </Text>
                    </PressableScale>
                    <PressableScale
                      onPress={() => deleteRecurringItem(item.id)}
                      style={[styles.delBtn, { backgroundColor: palette.brandCoralSoft }]}>
                      <Trash2 size={15} color={palette.brandCoralText} />
                    </PressableScale>
                  </View>
                </View>
              </View>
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
  maxCol: { width: '100%', maxWidth: 520, gap: 12 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 10 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  heroVal: { fontFamily: FontFamily.extraBold, fontSize: 28, fontVariant: ['tabular-nums'] },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 12 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: { flex: 1, height: 40, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  typeBtnText: { fontFamily: FontFamily.bold, fontSize: 13 },
  row2: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1 },
  input: {
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  addBtn: { width: 44, height: 44, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  itemTitle: { fontFamily: FontFamily.bold, fontSize: 15 },
  itemAmt: { fontFamily: FontFamily.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  itemFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  launchBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  launchText: { fontFamily: FontFamily.bold, fontSize: 12 },
  delBtn: { width: 36, height: 36, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
});
