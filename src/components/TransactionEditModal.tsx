import * as Haptics from 'expo-haptics';
import { ExternalLink, Link2, Trash2, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { CATEGORY_LIST } from '@/data/categories';
import { useAndroidKeyboardPadding } from '@/hooks/useAndroidKeyboardPadding';
import type { CategoryId, Transaction, TransactionType } from '@/types/finance';
import { sanitizeExternalUrl, toLocalDateISO } from '@/utils/formatters';

interface TransactionEditModalProps {
  visible: boolean;
  transaction: Transaction | null;
  defaultType?: TransactionType;
  onClose: () => void;
}

export function TransactionEditModal({
  visible,
  transaction,
  defaultType = 'expense',
  onClose,
}: TransactionEditModalProps) {
  const { palette, snapshot, addTransaction, updateTransaction, deleteTransaction } = useFinance();
  const insets = useSafeAreaInsets();
  const { androidBottomPadding, onContainerLayout } = useAndroidKeyboardPadding(0);

  const [type, setType] = useState<TransactionType>(defaultType);
  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId>('outros');
  const [paymentMethod, setPaymentMethod] = useState('Pix');
  const [dateISO, setDateISO] = useState(toLocalDateISO());
  const [productUrl, setProductUrl] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setErrorText(null);
    if (transaction) {
      setType(transaction.type);
      setTitle(transaction.title);
      setMerchant(transaction.merchant ?? '');
      setAmountText(transaction.amount.toFixed(2).replace('.', ','));
      setCategoryId(transaction.categoryId);
      setPaymentMethod(transaction.paymentMethod);
      setDateISO(transaction.dateISO);
      setProductUrl(transaction.productUrl ?? '');
    } else {
      setType(defaultType);
      setTitle('');
      setMerchant('');
      setAmountText('');
      setCategoryId(defaultType === 'income' ? 'salario' : 'outros');
      setPaymentMethod('Pix');
      setDateISO(toLocalDateISO());
      setProductUrl('');
    }
  }, [visible, transaction, defaultType]);

  const handleSave = () => {
    const cleanTitle = title.trim();
    const numeric = Number(amountText.trim().replace(/\./g, '').replace(',', '.'));
    if (!cleanTitle) {
      setErrorText('Informe o nome do item ou lançamento.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setErrorText('Informe um valor maior que zero.');
      return;
    }
    const cleanUrl = productUrl.trim();
    const safeUrl = cleanUrl ? sanitizeExternalUrl(cleanUrl) : undefined;
    if (cleanUrl && !safeUrl) {
      setErrorText('O link precisa começar com http:// ou https:// (ou ser um site válido).');
      return;
    }

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    if (transaction) {
      updateTransaction(transaction.id, {
        type,
        title: cleanTitle,
        merchant: merchant.trim() || undefined,
        amount: Math.round(numeric * 100) / 100,
        categoryId,
        paymentMethod,
        dateISO: /^\d{4}-\d{2}-\d{2}$/.test(dateISO) ? dateISO : transaction.dateISO,
        productUrl: safeUrl,
      });
    } else {
      addTransaction({
        type,
        title: cleanTitle,
        merchant: merchant.trim() || undefined,
        amount: Math.round(numeric * 100) / 100,
        categoryId,
        paymentMethod,
        dateISO: /^\d{4}-\d{2}-\d{2}$/.test(dateISO) ? dateISO : toLocalDateISO(),
        productUrl: safeUrl,
        source: 'manual',
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!transaction) return;
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    deleteTransaction(transaction.id);
    onClose();
  };

  const safePreviewUrl = sanitizeExternalUrl(productUrl);
  const availableCategories = CATEGORY_LIST.filter(
    (c) => c.type === 'both' || c.type === type,
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        onLayout={onContainerLayout}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.overlay,
          { backgroundColor: palette.overlayBackdrop },
          Platform.OS === 'android' ? { paddingBottom: androidBottomPadding } : null,
        ]}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
              paddingBottom: Math.max(insets.bottom, 18),
            },
          ]}>
          <View style={styles.header}>
            <Text style={[styles.heading, { color: palette.textPrimary }]}>
              {transaction ? 'Detalhes do lançamento' : 'Novo lançamento manual'}
            </Text>
            <PressableScale
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: palette.bgSubtle }]}
              accessibilityLabel="Fechar">
              <X size={18} color={palette.textPrimary} />
            </PressableScale>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.formBody}>
            <View style={styles.typeRow}>
              {(['expense', 'income'] as const).map((t) => {
                const active = type === t;
                const activeBg = t === 'income' ? palette.brandGreen : palette.brandCoral;
                return (
                  <PressableScale
                    key={t}
                    onPress={() => setType(t)}
                    style={[
                      styles.typeBtn,
                      {
                        backgroundColor: active ? activeBg : palette.bgSubtle,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.typeLabel,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {t === 'income' ? 'Entrada' : 'Saída'}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Item / Descrição</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Ex: Camiseta, Remédio, Salário"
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
            </View>

            <View style={styles.row2}>
              <View style={[styles.fieldGroup, styles.flex1]}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>Valor (R$)</Text>
                <TextInput
                  value={amountText}
                  onChangeText={setAmountText}
                  keyboardType="decimal-pad"
                  placeholder="200,00"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    styles.tabular,
                    {
                      color: palette.textPrimary,
                      backgroundColor: palette.bgCanvas,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                />
              </View>
              <View style={[styles.fieldGroup, styles.flex1]}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>Loja / Origem (opcional)</Text>
                <TextInput
                  value={merchant}
                  onChangeText={setMerchant}
                  placeholder="Ex: Shopee, iFood"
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
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                Link do produto (opcional)
              </Text>
              <View
                style={[
                  styles.linkInputWrap,
                  { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
                ]}>
                <Link2 size={16} color={palette.textSecondary} />
                <TextInput
                  value={productUrl}
                  onChangeText={setProductUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  placeholder="https://shopee.com.br/..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.linkInput, { color: palette.textPrimary }]}
                />
                {safePreviewUrl ? (
                  <PressableScale
                    onPress={() => void Linking.openURL(safePreviewUrl)}
                    style={[styles.openLinkBtn, { backgroundColor: palette.brandGreenSoft }]}>
                    <ExternalLink size={14} color={palette.brandGreenText} />
                  </PressableScale>
                ) : null}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Categoria</Text>
              <View style={styles.chipWrap}>
                {availableCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <PressableScale
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: selected ? cat.color : palette.bgSubtle,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.catChipText,
                          { color: selected ? '#FFFFFF' : palette.textPrimary },
                        ]}>
                        {cat.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Forma de Pagamento</Text>
              <View style={styles.chipWrap}>
                {snapshot.paymentMethods.map((pm) => {
                  const selected = paymentMethod === pm.name;
                  return (
                    <PressableScale
                      key={pm.id}
                      onPress={() => setPaymentMethod(pm.name)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: selected ? palette.brandForest : palette.bgSubtle,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.catChipText,
                          { color: selected ? '#FFFFFF' : palette.textPrimary },
                        ]}>
                        {pm.name}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>

            {errorText ? (
              <Text style={[styles.errorText, { color: palette.brandCoralText }]}>{errorText}</Text>
            ) : null}

            <View style={styles.actionsRow}>
              {transaction ? (
                <PressableScale
                  onPress={handleDelete}
                  style={[styles.deleteBtn, { backgroundColor: palette.brandCoralSoft }]}>
                  <Trash2 size={18} color={palette.brandCoralText} />
                  <Text style={[styles.deleteText, { color: palette.brandCoralText }]}>Excluir</Text>
                </PressableScale>
              ) : null}
              <PressableScale
                onPress={handleSave}
                style={[styles.saveBtn, { backgroundColor: palette.brandGreen }]}>
                <Text style={styles.saveText}>Salvar alterações</Text>
              </PressableScale>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropTap: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 1,
    maxHeight: '88%',
    paddingTop: 18,
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heading: {
    fontFamily: FontFamily.extraBold,
    fontSize: 18,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formBody: {
    gap: 14,
    paddingBottom: 16,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  input: {
    height: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  linkInputWrap: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  openLinkBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    minHeight: 36,
    justifyContent: 'center',
  },
  catChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  errorText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  deleteBtn: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});
