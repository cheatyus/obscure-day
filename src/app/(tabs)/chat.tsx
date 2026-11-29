import * as Haptics from 'expo-haptics';
import {
  Check,
  Eraser,
  ExternalLink,
  Link2,
  Menu,
  Pencil,
  RotateCcw,
  Send,
  X,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ObscureLogo } from '@/components/PorquimLogo';
import { PressableScale } from '@/components/PressableScale';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { FontFamily, getTabBarHeight, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import { useAndroidKeyboardPadding } from '@/hooks/useAndroidKeyboardPadding';
import type { ChatMessage, Transaction } from '@/types/finance';
import {
  formatCompactDomain,
  formatShortDateBR,
  formatSignedBRL,
  sanitizeExternalUrl,
} from '@/utils/formatters';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TOAST_ENTER = FadeInDown.duration(300).easing(EASE_OUT);
const TOAST_EXIT = FadeOutDown.duration(240).easing(EASE_OUT);

const QUICK_PROMPTS = [
  'comprei camiseta shoppe 200 reais',
  'gastei 35,50 no ifod hj',
  'recebi freela 450 pix',
  'quanto gastei hoje?',
  'qual meu saldo?',
];

export default function ChatScreen() {
  const {
    palette,
    snapshot,
    openDrawer,
    sendChatMessage,
    deleteTransaction,
    getTransactionById,
    clearChatHistory,
  } = useFinance();
  const insets = useSafeAreaInsets();
  const tabBarHeight = getTabBarHeight(insets.bottom, Platform.OS === 'web');
  const { androidBottomPadding, onContainerLayout, keyboardVisible } =
    useAndroidKeyboardPadding(tabBarHeight);

  const [inputText, setInputText] = useState('');
  const [linkFieldOpen, setLinkFieldOpen] = useState(false);
  const [optionalLink, setOptionalLink] = useState('');
  const [composerFocused, setComposerFocused] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const scrollToEnd = () => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 60);
  };

  useEffect(() => {
    if (keyboardVisible) {
      scrollToEnd();
    }
  }, [keyboardVisible]);

  const handleSend = (overrideText?: string) => {
    const textToSend = (overrideText ?? inputText).trim();
    if (!textToSend) return;

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const result = sendChatMessage(textToSend, optionalLink.trim() || undefined);
    if (!overrideText) {
      setInputText('');
      setOptionalLink('');
      setLinkFieldOpen(false);
    }
    if (result.createdTx) {
      setToastMsg('Lançamento salvo no aparelho');
    }
    scrollToEnd();
  };

  const handleUndo = (txId: string) => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    deleteTransaction(txId);
    setToastMsg('Lançamento removido');
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    const linkedTx = getTransactionById(item.transactionId);

    if (isUser) {
      return (
        <View style={styles.userRow}>
          <View style={[styles.userBubble, { backgroundColor: palette.userBubbleBg }]}>
            <Text style={[styles.userText, { color: palette.userBubbleText }]}>{item.text}</Text>
          </View>
        </View>
      );
    }

    if (linkedTx) {
      const cat = getCategoryMeta(linkedTx.categoryId);
      const safeUrl = sanitizeExternalUrl(linkedTx.productUrl);
      const displayTitle =
        linkedTx.merchant &&
        linkedTx.merchant.toLowerCase() !== linkedTx.title.toLowerCase()
          ? `${linkedTx.title} • ${linkedTx.merchant}`
          : linkedTx.title;

      return (
        <View style={styles.assistantRow}>
          <View
            style={[
              styles.receiptCard,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
              },
            ]}>
            <View style={styles.receiptHeader}>
              <View style={[styles.statusChip, { backgroundColor: palette.brandGreenSoft }]}>
                <Check size={12} color={palette.brandGreenText} strokeWidth={2.5} />
                <Text style={[styles.statusChipText, { color: palette.brandGreenText }]}>
                  {linkedTx.type === 'income' ? 'Entrada registrada' : 'Gasto registrado'}
                </Text>
              </View>
              <View style={[styles.catChip, { backgroundColor: cat.color }]}>
                <Text style={styles.catChipText}>{cat.label}</Text>
              </View>
            </View>

            <View style={styles.receiptMain}>
              <View style={styles.receiptTitleCol}>
                <Text style={[styles.receiptTitle, { color: palette.textPrimary }]}>
                  {displayTitle}
                </Text>
                <Text style={[styles.receiptMeta, { color: palette.textSecondary }]}>
                  {formatShortDateBR(linkedTx.dateISO)} • {linkedTx.paymentMethod}
                  {linkedTx.installments
                    ? ` • ${linkedTx.installments.total}x de ${formatSignedBRL(linkedTx.installments.perInstallment, 'expense').replace('-', '')}`
                    : ''}
                </Text>
              </View>
              <Text
                style={[
                  styles.receiptAmount,
                  {
                    color:
                      linkedTx.type === 'income'
                        ? palette.brandGreenText
                        : palette.brandCoralText,
                  },
                ]}>
                {formatSignedBRL(linkedTx.amount, linkedTx.type)}
              </Text>
            </View>

            {safeUrl ? (
              <PressableScale
                onPress={() => void Linking.openURL(safeUrl)}
                style={[
                  styles.productLinkBox,
                  {
                    backgroundColor: palette.bgCanvas,
                    borderColor: palette.borderSubtle,
                  },
                ]}
                accessibilityRole="link">
                <View style={styles.linkLeft}>
                  <Link2 size={14} color={palette.textPrimary} strokeWidth={2} />
                  <Text
                    style={[styles.linkDomain, { color: palette.textPrimary }]}
                    numberOfLines={1}
                    ellipsizeMode="middle">
                    {formatCompactDomain(safeUrl)}
                  </Text>
                </View>
                <View style={styles.linkRight}>
                  <Text style={[styles.openText, { color: palette.brandGreenText }]}>Abrir</Text>
                  <ExternalLink size={13} color={palette.brandGreenText} strokeWidth={2.2} />
                </View>
              </PressableScale>
            ) : (
              <PressableScale
                onPress={() => {
                  setEditingTx(linkedTx);
                  setModalVisible(true);
                }}
                style={styles.addLinkPrompt}>
                <Link2 size={13} color={palette.textSecondary} />
                <Text style={[styles.addLinkPromptText, { color: palette.textSecondary }]}>
                  + Anexar link do produto (opcional)
                </Text>
              </PressableScale>
            )}

            <View style={[styles.receiptActions, { borderTopColor: palette.borderSubtle }]}>
              <PressableScale
                onPress={() => {
                  setEditingTx(linkedTx);
                  setModalVisible(true);
                }}
                style={styles.actionLinkBtn}>
                <Pencil size={13} color={palette.textSecondary} />
                <Text style={[styles.actionLinkLabel, { color: palette.textSecondary }]}>
                  Editar
                </Text>
              </PressableScale>
              <PressableScale
                onPress={() => handleUndo(linkedTx.id)}
                style={styles.actionLinkBtn}>
                <RotateCcw size={13} color={palette.brandCoralText} />
                <Text style={[styles.actionLinkLabel, { color: palette.brandCoralText }]}>
                  Desfazer
                </Text>
              </PressableScale>
            </View>
          </View>
        </View>
      );
    }

    if (item.querySummary) {
      return (
        <View style={styles.assistantRow}>
          <View
            style={[
              styles.receiptCard,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
              },
            ]}>
            <Text style={[styles.queryTitle, { color: palette.textSecondary }]}>
              {item.querySummary.title}
            </Text>
            <Text style={[styles.queryValue, { color: palette.textPrimary }]}>
              {item.querySummary.value}
            </Text>
            <Text style={[styles.querySub, { color: palette.textSecondary }]}>
              {item.querySummary.subtitle}
            </Text>
            {item.querySummary.items && item.querySummary.items.length > 0 ? (
              <View style={[styles.queryList, { borderTopColor: palette.borderSubtle }]}>
                {item.querySummary.items.map((row, idx) => (
                  <View key={`${row.label}-${idx}`} style={styles.queryItemRow}>
                    <Text
                      style={[styles.queryItemLabel, { color: palette.textPrimary }]}
                      numberOfLines={1}>
                      {row.label}
                    </Text>
                    <Text style={[styles.queryItemAmt, { color: palette.textPrimary }]}>
                      {row.amount}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.assistantRow}>
        <View
          style={[
            styles.assistantBubble,
            {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
            },
          ]}>
          <Text style={[styles.assistantText, { color: palette.textPrimary }]}>{item.text}</Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      onLayout={onContainerLayout}
      style={[
        styles.screen,
        { backgroundColor: palette.bgCanvas },
        Platform.OS === 'android' ? { paddingBottom: androidBottomPadding } : null,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Custom Chat Header */}
      <View
        style={[
          styles.chatHeader,
          {
            paddingTop: Math.max(insets.top, 8),
            backgroundColor: palette.bgSurface,
            borderBottomColor: palette.borderSubtle,
          },
        ]}>
        <View style={styles.headerInner}>
          <View style={styles.headerLeft}>
            <PressableScale
              onPress={openDrawer}
              accessibilityLabel="Abrir menu lateral"
              style={[
                styles.menuBtn,
                { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
              ]}>
              <Menu size={19} color={palette.textPrimary} strokeWidth={2} />
            </PressableScale>
            <View
              style={[
                styles.pigAvatar,
                {
                  backgroundColor:
                    palette.mode === 'dark' ? palette.bgSubtle : palette.brandGreenSoft,
                },
              ]}>
              <ObscureLogo
                size={22}
                color={palette.mode === 'dark' ? palette.textPrimary : palette.brandGreenText}
              />
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: palette.textPrimary }]}>Obscure Day</Text>
              <Text
                style={[
                  styles.headerSub,
                  {
                    color:
                      palette.mode === 'dark' ? palette.textSecondary : palette.brandGreenText,
                  },
                ]}>
                Chat financeiro • Salvo no aparelho
              </Text>
            </View>
          </View>

          <PressableScale
            onPress={clearChatHistory}
            accessibilityLabel="Limpar conversa"
            style={[
              styles.clearBtn,
              { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
            ]}>
            <Eraser size={16} color={palette.textSecondary} />
          </PressableScale>
        </View>
      </View>

      {/* Suggestions Strip */}
      <View
        style={[
          styles.suggestionsWrap,
          { backgroundColor: palette.bgSurface, borderBottomColor: palette.borderSubtle },
        ]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.suggestionsContent}>
          {QUICK_PROMPTS.map((prompt) => (
            <PressableScale
              key={prompt}
              onPress={() => handleSend(prompt)}
              style={[
                styles.suggestionChip,
                { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
              ]}>
              <Text style={[styles.suggestionText, { color: palette.textPrimary }]}>
                {prompt}
              </Text>
            </PressableScale>
          ))}
        </ScrollView>
      </View>

      {/* Message List */}
      <FlatList
        ref={listRef}
        data={snapshot.chatMessages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.chatList}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
      />

      {/* Toast Overlay */}
      {toastMsg ? (
        <Animated.View
          entering={TOAST_ENTER}
          exiting={TOAST_EXIT}
          pointerEvents="none"
          style={[
            styles.toast,
            { backgroundColor: palette.brandForest, bottom: linkFieldOpen ? 124 : 78 },
          ]}>
          <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </Animated.View>
      ) : null}

      {/* Optional Product Link Bar */}
      {linkFieldOpen ? (
        <View
          style={[
            styles.optionalLinkBar,
            { backgroundColor: palette.bgSurface, borderTopColor: palette.borderSubtle },
          ]}>
          <Link2 size={15} color={palette.brandGreenText} />
          <TextInput
            value={optionalLink}
            onChangeText={setOptionalLink}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="Link do produto (opcional) — ex: https://shopee.com.br/..."
            placeholderTextColor={palette.textMuted}
            style={[styles.optionalLinkInput, { color: palette.textPrimary }]}
          />
          <PressableScale
            onPress={() => {
              setOptionalLink('');
              setLinkFieldOpen(false);
            }}
            hitSlop={8}>
            <X size={16} color={palette.textSecondary} />
          </PressableScale>
        </View>
      ) : null}

      {/* Composer */}
      <View
        style={[
          styles.composer,
          { backgroundColor: palette.bgSurface, borderTopColor: palette.borderSubtle },
        ]}>
        <View
          style={[
            styles.inputPill,
            {
              backgroundColor: palette.bgCanvas,
              borderColor: composerFocused ? palette.borderStrong : palette.borderSubtle,
            },
          ]}>
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            onSubmitEditing={() => handleSend()}
            returnKeyType="send"
            placeholder="Ex: comprei camiseta shoppe 200..."
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.textPrimary }]}
          />
          <PressableScale
            onPress={() => setLinkFieldOpen((v) => !v)}
            accessibilityLabel="Anexar link do produto (opcional)"
            style={[
              styles.linkToggleBtn,
              linkFieldOpen && { backgroundColor: palette.brandGreenSoft },
            ]}>
            <Link2
              size={18}
              color={linkFieldOpen ? palette.brandGreenText : palette.textSecondary}
              strokeWidth={2}
            />
          </PressableScale>
        </View>

        <PressableScale
          onPress={() => handleSend()}
          disabled={!inputText.trim()}
          dimOnDisabled={false}
          accessibilityLabel="Enviar mensagem"
          style={[
            styles.sendBtn,
            {
              backgroundColor: inputText.trim() ? palette.brandGreen : palette.bgSubtle,
            },
          ]}>
          <Send
            size={18}
            color={inputText.trim() ? '#FFFFFF' : palette.textMuted}
            strokeWidth={2.2}
          />
        </PressableScale>
      </View>

      <TransactionEditModal
        visible={modalVisible}
        transaction={editingTx}
        onClose={() => setModalVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  chatHeader: {
    borderBottomWidth: 1,
  },
  headerInner: {
    height: 58,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pigAvatar: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 16,
  },
  headerSub: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
  },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsWrap: {
    borderBottomWidth: 1,
  },
  suggestionsContent: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  suggestionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  chatList: {
    padding: 16,
    gap: 12,
    paddingBottom: 24,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radii.lg,
    borderBottomRightRadius: 4,
  },
  userText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  assistantRow: {
    alignItems: 'flex-start',
  },
  assistantBubble: {
    maxWidth: '88%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radii.lg,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  assistantText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  receiptCard: {
    width: '92%',
    maxWidth: 360,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  statusChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  catChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  receiptMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  receiptTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  receiptTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  receiptMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  receiptAmount: {
    fontFamily: FontFamily.extraBold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  productLinkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  linkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  linkDomain: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    flexShrink: 1,
  },
  linkRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  openText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  addLinkPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  addLinkPromptText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  receiptActions: {
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: 'row',
    gap: 18,
  },
  actionLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  actionLinkLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  queryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  queryValue: {
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  querySub: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  queryList: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 6,
  },
  queryItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  queryItemLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    flex: 1,
  },
  queryItemAmt: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toastText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  optionalLinkBar: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionalLinkInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  composer: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputPill: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  linkToggleBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
