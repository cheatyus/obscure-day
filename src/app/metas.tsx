import { Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { SubPageHeader } from '@/components/SubPageHeader';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { formatBRL, formatPercent } from '@/utils/formatters';

export default function MetasScreen() {
  const { palette, snapshot, addGoal, contributeGoal, deleteGoal } = useFinance();
  const [title, setTitle] = useState('');
  const [targetText, setTargetText] = useState('');

  const handleAdd = () => {
    const clean = title.trim();
    const target = Number(targetText.replace(/\./g, '').replace(',', '.'));
    if (!clean || !Number.isFinite(target) || target <= 0) return;
    addGoal({
      title: clean,
      targetAmount: Math.round(target * 100) / 100,
      currentAmount: 0,
      deadlineLabel: 'Sem prazo',
      accentColor: '#2CA622',
    });
    setTitle('');
    setTargetText('');
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Metas & Investimentos" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>NOVA META</Text>
            <View style={styles.row}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Ex: Trocar notebook"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, styles.flex1, { color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
              <TextInput
                value={targetText}
                onChangeText={setTargetText}
                keyboardType="decimal-pad"
                placeholder="Meta R$"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { width: 110, color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
              <PressableScale onPress={handleAdd} style={[styles.addBtn, { backgroundColor: palette.brandGreen }]}>
                <Plus size={20} color="#FFFFFF" />
              </PressableScale>
            </View>
          </View>

          {snapshot.goals.length === 0 ? (
            <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
              <Text style={[styles.emptyCopy, { color: palette.textSecondary }]}>
                Nenhuma meta cadastrada ainda. Crie sua primeira acima!
              </Text>
            </View>
          ) : (
            snapshot.goals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
              return (
                <View
                  key={g.id}
                  style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
                  <View style={styles.goalTop}>
                    <View>
                      <Text style={[styles.goalTitle, { color: palette.textPrimary }]}>{g.title}</Text>
                      <Text style={[styles.goalSub, { color: palette.textSecondary }]}>
                        Prazo: {g.deadlineLabel} • {formatPercent(pct)}
                      </Text>
                    </View>
                    <PressableScale
                      onPress={() => deleteGoal(g.id)}
                      style={[styles.delBtn, { backgroundColor: palette.brandCoralSoft }]}>
                      <Trash2 size={15} color={palette.brandCoralText} />
                    </PressableScale>
                  </View>

                  <View style={[styles.track, { backgroundColor: palette.bgSubtle }]}>
                    <View style={[styles.fill, { width: `${pct}%`, backgroundColor: g.accentColor }]} />
                  </View>

                  <View style={styles.goalBottom}>
                    <Text style={[styles.goalAmounts, { color: palette.textPrimary }]}>
                      {formatBRL(g.currentAmount)}{' '}
                      <Text style={{ color: palette.textSecondary }}>de {formatBRL(g.targetAmount)}</Text>
                    </Text>
                    <PressableScale
                      onPress={() => contributeGoal(g.id, 100)}
                      style={[styles.boostBtn, { backgroundColor: palette.brandGreenSoft }]}>
                      <Text style={[styles.boostText, { color: palette.brandGreenText }]}>+ R$ 100</Text>
                    </PressableScale>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32, alignItems: 'center' },
  maxCol: { width: '100%', maxWidth: 520, gap: 12 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 12 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  row: { flexDirection: 'row', gap: 8 },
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
  emptyCopy: { fontFamily: FontFamily.medium, fontSize: 13, textAlign: 'center' },
  goalTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalTitle: { fontFamily: FontFamily.bold, fontSize: 16 },
  goalSub: { fontFamily: FontFamily.medium, fontSize: 12, marginTop: 2 },
  delBtn: { width: 36, height: 36, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  track: { height: 10, borderRadius: Radii.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radii.pill },
  goalBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalAmounts: { fontFamily: FontFamily.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
  boostBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radii.pill },
  boostText: { fontFamily: FontFamily.bold, fontSize: 12 },
});
