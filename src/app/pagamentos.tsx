import { Plus, Trash2, Wallet } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { SubPageHeader } from '@/components/SubPageHeader';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

export default function PagamentosScreen() {
  const { palette, snapshot, addPaymentMethod, togglePaymentMethod, deletePaymentMethod } = useFinance();
  const [name, setName] = useState('');

  const handleAdd = () => {
    const clean = name.trim();
    if (!clean) return;
    addPaymentMethod({ name: clean, kind: 'credit', active: true });
    setName('');
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Formas de Pagamento" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ADICIONAR CARTÃO OU CONTA</Text>
            <View style={styles.row}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Ex: Cartão Itaú, Vale Alimentação"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, styles.flex1, { color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
              <PressableScale onPress={handleAdd} style={[styles.addBtn, { backgroundColor: palette.brandGreen }]}>
                <Plus size={20} color="#FFFFFF" />
              </PressableScale>
            </View>
          </View>

          {snapshot.paymentMethods.map((pm) => (
            <View
              key={pm.id}
              style={[styles.cardRow, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
              <View style={styles.left}>
                <Wallet size={18} color={palette.brandGreenText} />
                <Text style={[styles.pmName, { color: palette.textPrimary }]}>{pm.name}</Text>
              </View>
              <View style={styles.right}>
                <Switch
                  value={pm.active}
                  onValueChange={() => togglePaymentMethod(pm.id)}
                  trackColor={{ false: palette.bgSubtle, true: palette.brandGreen }}
                  thumbColor="#FFFFFF"
                  {...(Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {})}
                />
                {snapshot.paymentMethods.length > 1 ? (
                  <PressableScale
                    onPress={() => deletePaymentMethod(pm.id)}
                    style={[styles.delBtn, { backgroundColor: palette.brandCoralSoft }]}>
                    <Trash2 size={15} color={palette.brandCoralText} />
                  </PressableScale>
                ) : null}
              </View>
            </View>
          ))}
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
  cardRow: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pmName: { fontFamily: FontFamily.bold, fontSize: 15 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  delBtn: { width: 36, height: 36, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
});
