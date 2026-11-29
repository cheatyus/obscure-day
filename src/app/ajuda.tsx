import { router } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { SubPageHeader } from '@/components/SubPageHeader';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

const EXAMPLES = [
  {
    title: 'Compra comum com erro de digitação',
    example: '"comprei camiseta shoppe 200 reais"',
    result: 'Salva Camiseta • Shopee • -R$ 200,00 em Vestuário',
  },
  {
    title: 'Compra com link opcional do produto',
    example: '"comprei fone amazom 199,90 https://amazon.com.br/dp/..."',
    result: 'Salva o valor, o item, a loja e o botão Abrir produto',
  },
  {
    title: 'Gírias, abreviações e data',
    example: '"gastei 35,50 no ifod hj" ou "duzentos conto mercado onten"',
    result: 'Entende valores por extenso, k/mil, hoje, ontem e abreviações',
  },
  {
    title: 'Parcelamentos e receitas',
    example: '"parcelei celular 1800 em 6x" ou "recebi meu sallario 6k"',
    result: 'Calcula parcelas automaticamente e separa Entradas e Saídas',
  },
  {
    title: 'Perguntas no próprio chat',
    example: '"qual meu saldo?", "quanto gastei hoje?", "como ta meu limite?"',
    result: 'Responde na hora com os dados salvos no aparelho',
  },
];

export default function AjudaScreen() {
  const { palette } = useFinance();

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <SubPageHeader title="Ajuda do Chat Obscure Day" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxCol}>
          {EXAMPLES.map((ex) => (
            <View
              key={ex.title}
              style={[styles.card, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}>
              <Text style={[styles.title, { color: palette.textPrimary }]}>{ex.title}</Text>
              <View style={[styles.codeBox, { backgroundColor: palette.bgCanvas }]}>
                <Text style={[styles.exampleText, { color: palette.brandGreenText }]}>
                  {ex.example}
                </Text>
              </View>
              <Text style={[styles.resultText, { color: palette.textSecondary }]}>{ex.result}</Text>
            </View>
          ))}

          <PressableScale
            onPress={() => router.replace('/(tabs)/chat')}
            style={[styles.cta, { backgroundColor: palette.brandGreen }]}>
            <MessageCircle size={18} color="#FFFFFF" />
            <Text style={styles.ctaText}>Ir para o Chat Obscure Day</Text>
          </PressableScale>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32, alignItems: 'center' },
  maxCol: { width: '100%', maxWidth: 520, gap: 12 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 8 },
  title: { fontFamily: FontFamily.bold, fontSize: 15 },
  codeBox: { borderRadius: Radii.sm, padding: 10 },
  exampleText: { fontFamily: FontFamily.bold, fontSize: 13 },
  resultText: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 17 },
  cta: {
    height: 48,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  ctaText: { fontFamily: FontFamily.bold, fontSize: 15, color: '#FFFFFF' },
});
