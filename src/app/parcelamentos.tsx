import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SubPageHeader } from '@/components/SubPageHeader';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { TransactionRow } from '@/components/TransactionRow';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { Transaction } from '@/types/finance';
import { formatBRL, pluralizePt } from '@/utils/formatters';

export default function ParcelamentosScreen() {
  const { palette, snapshot } = useFinance();
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const installmentTxs = useMemo(
    () => snapshot.transactions.filter((t) => t.installments && t.installments.total > 1),
    [snapshot.transactions],
  );

  const monthlyCommitment = useMemo(
    () => installmentTxs.reduce((acc, t) => acc + (t.installments?.perInstallment ?? 0), 0),
    [installmentTxs],
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Parcelamentos" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>PARCELA MENSAL TOTAL</Text>
            <Text style={[styles.heroVal, { color: palette.textPrimary }]}>{formatBRL(monthlyCommitment)}</Text>
            <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
              {pluralizePt(installmentTxs.length, 'compra parcelada ativa', 'compras parceladas ativas')} — dica: no chat diga &ldquo;parcelei celular 1800 em 6x&rdquo;.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            {installmentTxs.length === 0 ? (
              <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                Nenhuma compra parcelada registrada ainda.
              </Text>
            ) : (
              installmentTxs.map((tx, idx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  onPress={() => setEditingTx(tx)}
                  showDivider={idx < installmentTxs.length - 1}
                />
              ))
            )}
          </View>
        </View>
      </ScrollView>

      <TransactionEditModal
        visible={editingTx !== null}
        transaction={editingTx}
        onClose={() => setEditingTx(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32, alignItems: 'center' },
  maxCol: { width: '100%', maxWidth: 520, gap: 12 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 8 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.8 },
  heroVal: { fontFamily: FontFamily.extraBold, fontSize: 28, fontVariant: ['tabular-nums'] },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 17 },
});
