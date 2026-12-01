import { Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { FamilyGoal } from '@/types/finance';
import { formatBRL, formatPercent, pluralizePt } from '@/utils/formatters';

interface FamilyGoalsViewProps {
  goals: FamilyGoal[];
  totalSaved: number;
  totalTarget: number;
  totalCount: number;
  activeScopeName: string;
  currentUid: string | null;
  memberColorMap: Map<string, string>;
}

export function FamilyGoalsView({
  goals,
  totalSaved,
  totalTarget,
  totalCount,
  activeScopeName,
  currentUid,
  memberColorMap,
}: FamilyGoalsViewProps) {
  const { palette, addGoal, contributeGoal, deleteGoal } = useFinance();
  const [title, setTitle] = useState('');
  const [targetText, setTargetText] = useState('');
  const [deadlineText, setDeadlineText] = useState('');

  const overallPct = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;

  const handleAdd = () => {
    const clean = title.trim();
    const target = Number(targetText.replace(/\./g, '').replace(',', '.'));
    if (!clean || !Number.isFinite(target) || target <= 0) return;
    addGoal({
      title: clean,
      targetAmount: Math.round(target * 100) / 100,
      currentAmount: 0,
      deadlineLabel: deadlineText.trim() || 'Sem prazo',
      accentColor: '#2CA622',
    });
    setTitle('');
    setTargetText('');
    setDeadlineText('');
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          METAS & INVESTIMENTOS ({activeScopeName.toUpperCase()})
        </Text>
        <Text style={[styles.heroVal, { color: palette.brandGreenText }]}>
          {formatBRL(totalSaved)}
        </Text>
        <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
          Guardado de {formatBRL(totalTarget)} ({formatPercent(overallPct)}) •{' '}
          {pluralizePt(totalCount, 'meta ativa', 'metas ativas')}
        </Text>
        <View style={[styles.track, { backgroundColor: palette.bgSubtle }]}>
          <View
            style={[
              styles.fill,
              { width: `${overallPct}%`, backgroundColor: palette.brandGreen },
            ]}
          />
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          SUA NOVA META / INVESTIMENTO
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Ex: Viagem, Reserva, Casa..."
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
        <View style={styles.row}>
          <TextInput
            value={targetText}
            onChangeText={setTargetText}
            keyboardType="decimal-pad"
            placeholder="Meta (R$)"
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
            value={deadlineText}
            onChangeText={setDeadlineText}
            placeholder="Prazo (ex: Dez/26)"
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
          <PressableScale
            onPress={handleAdd}
            accessibilityLabel="Criar meta"
            style={[styles.addBtn, { backgroundColor: palette.brandGreen }]}>
            <Plus size={20} color="#FFFFFF" />
          </PressableScale>
        </View>
      </View>

      {goals.length === 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <Text style={[styles.emptyCopy, { color: palette.textSecondary }]}>
            Nenhuma meta sincronizada neste escopo ainda. Crie sua primeira acima!
          </Text>
        </View>
      ) : (
        goals.map((g) => {
          const pct =
            g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
          const isSelf = currentUid === g.ownerUid;
          const ownerColor = memberColorMap.get(g.ownerUid) ?? g.accentColor ?? '#38BDF8';
          return (
            <View
              key={`${g.ownerUid}_${g.originalGoalId}`}
              style={[
                styles.card,
                { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
              ]}>
              <View style={styles.goalTop}>
                <View style={styles.flex1}>
                  <Text style={[styles.goalTitle, { color: palette.textPrimary }]}>{g.title}</Text>
                  <View style={styles.metaRow}>
                    <View style={[styles.ownerPill, { backgroundColor: palette.bgSubtle }]}>
                      <View style={[styles.ownerDot, { backgroundColor: ownerColor }]} />
                      <Text style={[styles.ownerText, { color: palette.textPrimary }]}>
                        {isSelf ? `${g.ownerName} (você)` : g.ownerName}
                      </Text>
                    </View>
                    <Text style={[styles.goalSub, { color: palette.textSecondary }]}>
                      Prazo: {g.deadlineLabel} • {formatPercent(pct)}
                    </Text>
                  </View>
                </View>
                {isSelf ? (
                  <PressableScale
                    onPress={() => deleteGoal(g.originalGoalId)}
                    style={[styles.delBtn, { backgroundColor: palette.brandCoralSoft }]}>
                    <Trash2 size={15} color={palette.brandCoralText} />
                  </PressableScale>
                ) : null}
              </View>

              <View style={[styles.track, { backgroundColor: palette.bgSubtle }]}>
                <View
                  style={[
                    styles.fill,
                    { width: `${pct}%`, backgroundColor: ownerColor },
                  ]}
                />
              </View>

              <View style={styles.goalBottom}>
                <Text style={[styles.goalAmounts, { color: palette.textPrimary }]}>
                  {formatBRL(g.currentAmount)}{' '}
                  <Text style={{ color: palette.textSecondary }}>
                    de {formatBRL(g.targetAmount)}
                  </Text>
                </Text>
                {isSelf ? (
                  <View style={styles.boostRow}>
                    <PressableScale
                      onPress={() => contributeGoal(g.originalGoalId, 100)}
                      style={[styles.boostBtn, { backgroundColor: palette.brandGreenSoft }]}>
                      <Text style={[styles.boostText, { color: palette.brandGreenText }]}>
                        + R$ 100
                      </Text>
                    </PressableScale>
                    <PressableScale
                      onPress={() => contributeGoal(g.originalGoalId, 500)}
                      style={[styles.boostBtn, { backgroundColor: palette.brandGreenSoft }]}>
                      <Text style={[styles.boostText, { color: palette.brandGreenText }]}>
                        + R$ 500
                      </Text>
                    </PressableScale>
                  </View>
                ) : (
                  <Text style={[styles.goalSub, { color: palette.textMuted }]}>Meta do membro</Text>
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
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 12 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  heroVal: { fontFamily: FontFamily.extraBold, fontSize: 28, fontVariant: ['tabular-nums'] },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8 },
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
  emptyCopy: { fontFamily: FontFamily.medium, fontSize: 13, textAlign: 'center' },
  goalTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  goalTitle: { fontFamily: FontFamily.bold, fontSize: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 },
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
  goalSub: { fontFamily: FontFamily.medium, fontSize: 12 },
  delBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 10, borderRadius: Radii.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radii.pill },
  goalBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalAmounts: { fontFamily: FontFamily.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
  boostRow: { flexDirection: 'row', gap: 6 },
  boostBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radii.pill },
  boostText: { fontFamily: FontFamily.bold, fontSize: 12 },
});
