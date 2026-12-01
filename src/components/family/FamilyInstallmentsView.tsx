import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TransactionRow } from '@/components/TransactionRow';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { computeFamilyInstallments } from '@/services/familyCalculations';
import type { FamilyTransaction } from '@/types/finance';
import { formatBRL, pluralizePt } from '@/utils/formatters';

interface FamilyInstallmentsViewProps {
  transactions: FamilyTransaction[];
  selectedMemberUid: string | 'all';
  activeScopeName: string;
  currentUid: string | null;
  memberColorMap: Map<string, string>;
  onPressTransaction: (tx: FamilyTransaction) => void;
}

export function FamilyInstallmentsView({
  transactions,
  selectedMemberUid,
  activeScopeName,
  currentUid,
  memberColorMap,
  onPressTransaction,
}: FamilyInstallmentsViewProps) {
  const { palette } = useFinance();

  const summary = useMemo(
    () => computeFamilyInstallments(transactions, selectedMemberUid),
    [transactions, selectedMemberUid],
  );

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          PARCELA MENSAL TOTAL ({activeScopeName.toUpperCase()})
        </Text>
        <Text style={[styles.heroVal, { color: palette.textPrimary }]}>
          {formatBRL(summary.monthlyCommitment)}
        </Text>
        <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
          {pluralizePt(summary.count, 'compra parcelada ativa', 'compras parceladas ativas')} — dica: no Chat IA diga &ldquo;parcelei celular 1800 em 6x&rdquo;.
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        {summary.items.length === 0 ? (
          <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
            Nenhuma compra parcelada registrada neste escopo ainda.
          </Text>
        ) : (
          summary.items.map((tx, idx) => (
            <TransactionRow
              key={`${tx.ownerUid}_${tx.originalTxId}`}
              transaction={tx}
              onPress={() => onPressTransaction(tx)}
              showDivider={idx < summary.items.length - 1}
              ownerBadge={{
                name: currentUid === tx.ownerUid ? `${tx.ownerName} (você)` : tx.ownerName,
                color: memberColorMap.get(tx.ownerUid) ?? '#38BDF8',
              }}
            />
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 8 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  heroVal: { fontFamily: FontFamily.extraBold, fontSize: 28, fontVariant: ['tabular-nums'] },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 17 },
});
