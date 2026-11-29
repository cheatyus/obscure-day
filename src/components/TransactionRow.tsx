import { ExternalLink, Link2 } from 'lucide-react-native';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import type { Transaction } from '@/types/finance';
import {
  formatShortDateBR,
  formatSignedBRL,
  sanitizeExternalUrl,
} from '@/utils/formatters';

interface TransactionRowProps {
  transaction: Transaction;
  onPress?: () => void;
  showDivider?: boolean;
}

export function TransactionRow({ transaction, onPress, showDivider = true }: TransactionRowProps) {
  const { palette } = useFinance();
  const cat = getCategoryMeta(transaction.categoryId);
  const safeUrl = sanitizeExternalUrl(transaction.productUrl);

  const displayTitle =
    transaction.merchant &&
    transaction.merchant.toLowerCase() !== transaction.title.toLowerCase()
      ? `${transaction.title} (${transaction.merchant})`
      : transaction.title;

  const amountColor =
    transaction.type === 'income' ? palette.brandGreenText : palette.brandCoralText;

  const handleOpenLink = () => {
    if (!safeUrl) return;
    void Linking.openURL(safeUrl);
  };

  return (
    <View
      style={[
        styles.outer,
        showDivider && { borderBottomWidth: 1, borderBottomColor: palette.borderSubtle },
      ]}>
      <PressableScale onPress={onPress} style={styles.row} accessibilityRole="button">
        <View style={styles.leftCol}>
          <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={2}>
            {displayTitle}
          </Text>
          <View style={styles.metaRow}>
            <View style={[styles.dot, { backgroundColor: cat.color }]} />
            <Text style={[styles.meta, { color: palette.textSecondary }]} numberOfLines={1}>
              {formatShortDateBR(transaction.dateISO)} • {cat.label}
              {transaction.installments
                ? ` • ${transaction.installments.current}/${transaction.installments.total}x`
                : ''}
            </Text>
          </View>
          {safeUrl ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleOpenLink();
              }}
              hitSlop={8}
              style={[
                styles.linkPill,
                { backgroundColor: palette.brandGreenSoft },
              ]}
              accessibilityRole="link"
              accessibilityLabel={`Abrir link do produto ${displayTitle}`}>
              <Link2 size={12} color={palette.brandGreenText} strokeWidth={2.2} />
              <Text style={[styles.linkLabel, { color: palette.brandGreenText }]}>
                Ver produto
              </Text>
              <ExternalLink size={11} color={palette.brandGreenText} strokeWidth={2.2} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.rightCol}>
          <Text style={[styles.amount, { color: amountColor }]}>
            {formatSignedBRL(transaction.amount, transaction.type)}
          </Text>
          <Text style={[styles.method, { color: palette.textMuted }]}>
            {transaction.paymentMethod}
          </Text>
        </View>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
    minHeight: 48,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: Radii.pill,
    flexShrink: 0,
  },
  meta: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  linkPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    marginTop: 2,
  },
  linkLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  rightCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
    gap: 2,
  },
  amount: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  method: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
});
