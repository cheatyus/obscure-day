import { Check, HardDrive, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { SubPageHeader } from '@/components/SubPageHeader';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

export default function ContaScreen() {
  const {
    palette,
    snapshot,
    setUserName,
    setMonthlyLimit,
    toggleDarkMode,
    clearAllData,
  } = useFinance();

  const [nameDraft, setNameDraft] = useState(snapshot.preferences.userName);
  const [limitDraft, setLimitDraft] = useState(String(snapshot.preferences.monthlyLimit));
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSaveProfile = () => {
    setUserName(nameDraft);
    const num = Number(limitDraft.replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) {
      setMonthlyLimit(Math.round(num * 100) / 100);
    }
    setSavedNotice('Preferências salvas localmente!');
    setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleClear = () => {
    if (Platform.OS === 'web') {
      void clearAllData();
      setSavedNotice('Todos os dados locais foram apagados.');
      return;
    }
    Alert.alert('Começar do zero', 'Apagar todas as transações e mensagens salvas no aparelho?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar tudo',
        style: 'destructive',
        onPress: () => void clearAllData(),
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Conta & Armazenamento" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>PERFIL E ORÇAMENTO</Text>
            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Seu nome</Text>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                style={[styles.input, { color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
            </View>
            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Limite mensal de gastos (R$)</Text>
              <TextInput
                value={limitDraft}
                onChangeText={setLimitDraft}
                keyboardType="decimal-pad"
                style={[styles.input, { color: palette.textPrimary, backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle }]}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={[styles.label, { color: palette.textPrimary }]}>Modo Escuro</Text>
              <Switch
                value={snapshot.preferences.darkMode}
                onValueChange={toggleDarkMode}
                trackColor={{ false: palette.bgSubtle, true: palette.brandGreen }}
                thumbColor="#FFFFFF"
                {...(Platform.OS === 'web' ? ({ activeThumbColor: '#FFFFFF' } as object) : {})}
              />
            </View>

            <PressableScale onPress={handleSaveProfile} style={[styles.saveBtn, { backgroundColor: palette.brandGreen }]}>
              <Text style={styles.saveBtnText}>Salvar alterações</Text>
            </PressableScale>

            {savedNotice ? (
              <View style={styles.noticeRow}>
                <Check size={14} color={palette.brandGreenText} />
                <Text style={[styles.noticeText, { color: palette.brandGreenText }]}>{savedNotice}</Text>
              </View>
            ) : null}
          </View>

          <View style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
            <View style={styles.storageHdr}>
              <HardDrive size={18} color={palette.brandGreenText} />
              <Text style={[styles.storageTitle, { color: palette.textPrimary }]}>
                Armazenamento local no dispositivo
              </Text>
            </View>
            <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
              Seus gastos, receitas, conversas e links opcionais de produtos ficam salvos apenas no armazenamento local deste aparelho (pronto para futura migração para SQLite). Se você limpar os dados ou desinstalar o app, o histórico local é removido.
            </Text>

            <View style={styles.btnStack}>
              <PressableScale
                onPress={handleClear}
                style={[styles.dangerBtn, { backgroundColor: palette.brandCoralSoft }]}>
                <Trash2 size={16} color={palette.brandCoralText} />
                <Text style={[styles.dangerText, { color: palette.brandCoralText }]}>
                  Começar do zero (apagar tudo)
                </Text>
              </PressableScale>
            </View>
          </View>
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
  field: { gap: 6 },
  label: { fontFamily: FontFamily.semiBold, fontSize: 13 },
  input: {
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  saveBtn: { height: 46, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#FFFFFF' },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noticeText: { fontFamily: FontFamily.bold, fontSize: 12 },
  storageHdr: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  storageTitle: { fontFamily: FontFamily.bold, fontSize: 15 },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 13, lineHeight: 19 },
  btnStack: { gap: 8, marginTop: 4 },
  dangerBtn: {
    height: 44,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerText: { fontFamily: FontFamily.bold, fontSize: 13 },
  secondaryBtn: {
    height: 44,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryText: { fontFamily: FontFamily.bold, fontSize: 13 },
});
