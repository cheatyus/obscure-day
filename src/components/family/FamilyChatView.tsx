import * as Haptics from 'expo-haptics';
import { Eraser, Check, ExternalLink, Link2, Pencil, RotateCcw, Send, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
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
import { FAMILY_GREEN_FILL, getFamilyGreenInk } from '@/components/family/familyTheme';
import { PressableScale } from '@/components/PressableScale';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { FontFamily, getTabBarHeight, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import { useAndroidKeyboardPadding } from '@/hooks/useAndroidKeyboardPadding';
import type { FamilyDashboardMetrics } from '@/services/familyCalculations';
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

const FAMILY_QUICK_PROMPTS = [
  'comprei pizza 85',
  'recebi freela 450',
  'qual nosso saldo?',
  'quanto gastamos hoje?',
  'como estão as metas?',
];

interface FamilyChatViewProps {
  scopeMemberUid: string | 'all';
  activeScopeName: string;
  familyMetrics: FamilyDashboardMetrics;
  iosKeyboardVerticalOffset?: number;
}

export function FamilyChatView({
  scopeMemberUid,
  activeScopeName,
  familyMetrics,
  iosKeyboardVerticalOffset = 0,
}: FamilyChatViewProps) {
  const {
    palette,
    snapshot,
    sendFamilyChatMessage,
    deleteTransaction,
    getTransactionById,
    clearFamilyChatHistory,
  } = useFinance();
  const greenInk = getFamilyGreenInk(palette);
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
  const [nativeHeight, setNativeHeight] = useState(0);
  const [webKeyboardPadding, setWebKeyboardPadding] = useState(0);
  const [compactWebViewport, setCompactWebViewport] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);

  const messages = snapshot.familyChatMessages ?? [];

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 60);
  }, []);

  useEffect(() => {
    if (keyboardVisible) {
      scrollToEnd();
    }
  }, [keyboardVisible, scrollToEnd]);

  // Keep composer visible above the virtual keyboard in iOS Safari / mobile browsers that do not shrink 100dvh
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const syncWebViewport = () => {
      const vv = window.visualViewport;
      const vHeight = vv ? vv.height : window.innerHeight;
      setCompactWebViewport(vHeight > 0 && vHeight < 520);

      if (!vv || !containerRef.current) {
        setWebKeyboardPadding(0);
        return;
      }
      const unzoomed = (vv.scale ?? 1) <= 1.05;
      const keyboardOverlaid = unzoomed && vv.height < window.innerHeight - 90;
      if (!keyboardOverlaid) {
        setWebKeyboardPadding(0);
        return;
      }
      const node = containerRef.current as unknown as {
        getBoundingClientRect?: () => { bottom: number };
      };
      const rect = node.getBoundingClientRect?.();
      if (!rect) {
        setWebKeyboardPadding(0);
        return;
      }
      const visibleBottom = vv.offsetTop + vv.height;
      const overlap = Math.max(0, Math.round(rect.bottom - visibleBottom));
      setWebKeyboardPadding(overlap);
    };

    syncWebViewport();
    const vv = window.visualViewport;
    window.addEventListener('resize', syncWebViewport);
    vv?.addEventListener('resize', syncWebViewport);
    vv?.addEventListener('scroll', syncWebViewport);
    return () => {
      window.removeEventListener('resize', syncWebViewport);
      vv?.removeEventListener('resize', syncWebViewport);
      vv?.removeEventListener('scroll', syncWebViewport);
    };
  }, []);

  // Dismiss native keyboard cleanly if user taps outside before leaving
  useEffect(() => {
    return () => {
      if (Platform.OS !== 'web') {
        Keyboard.dismiss();
      }
    };
  }, []);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setNativeHeight(event.nativeEvent.layout.height);
      onContainerLayout(event);
    },
    [onContainerLayout],
  );

  const handleSend = (overrideText?: string) => {
    const textToSend = (overrideText ?? inputText).trim();
    if (!textToSend) return;

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const result = sendFamilyChatMessage({
      text: textToSend,
      scopeMemberUid,
      activeScopeName,
      familyMetrics,
      optionalUrl: optionalLink.trim() || undefined,
    });
    if (!overrideText) {
      setInputText('');
      setOptionalLink('');
      setLinkFieldOpen(false);
    }
    if (result.createdTx) {
      setToastMsg('Salvo e somado na família');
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
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}>
            <View style={styles.receiptHeader}>
              <View style={[styles.statusChip, { backgroundColor: palette.brandGreenSoft }]}>
                <Check size={12} color={greenInk} strokeWidth={2.5} />
                <Text style={[styles.statusChipText, { color: greenInk }]}>
                  {linkedTx.type === 'income' ? 'Entrada na família' : 'Gasto na família'}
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
                        ? greenInk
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
                  { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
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
                  <Text style={[styles.openText, { color: greenInk }]}>Abrir</Text>
                  <ExternalLink size={13} color={greenInk} strokeWidth={2.2} />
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
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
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
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}>
          <Text style={[styles.assistantText, { color: palette.textPrimary }]}>{item.text}</Text>
        </View>
      </View>
    );
  };

  const isCompactNativeKeyboard =
    Platform.OS !== 'web' &&
    keyboardVisible &&
    nativeHeight > 0 &&
    nativeHeight - androidBottomPadding < 250;
  const showSuggestions = !(Platform.OS === 'web' ? compactWebViewport : isCompactNativeKeyboard);
  const bottomKeyboardPadding =
    Platform.OS === 'android'
      ? androidBottomPadding
      : Platform.OS === 'web'
        ? webKeyboardPadding
        : 0;

  return (
    <View ref={containerRef} onLayout={handleLayout} style={styles.container}>
      <KeyboardAvoidingView
        style={[
          styles.container,
          bottomKeyboardPadding > 0 ? { paddingBottom: bottomKeyboardPadding } : null,
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? iosKeyboardVerticalOffset : 0}>
        {/* Suggestions Strip + Clear action */}
        {showSuggestions ? (
          <View
            style={[
              styles.suggestionsWrap,
              { backgroundColor: palette.bgSurface, borderBottomColor: palette.borderSubtle },
            ]}>
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.suggestionsContent}>
              <PressableScale
                onPress={clearFamilyChatHistory}
                accessibilityLabel="Limpar chat da família"
                style={[
                  styles.clearBtn,
                  { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
                ]}>
                <Eraser size={13} color={palette.textSecondary} />
                <Text style={[styles.clearLabel, { color: palette.textSecondary }]}>Limpar</Text>
              </PressableScale>
              {FAMILY_QUICK_PROMPTS.map((prompt) => (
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
        ) : null}

        {/* Message List */}
        <FlatList
          ref={listRef}
          style={styles.messageList}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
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
              {
                backgroundColor: palette.mode === 'dark' ? palette.bgElevated : '#142617',
                bottom: linkFieldOpen ? 124 : 78,
              },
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
            <Link2 size={15} color={greenInk} />
            <TextInput
              value={optionalLink}
              onChangeText={setOptionalLink}
              onFocus={scrollToEnd}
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
              onFocus={() => {
                setComposerFocused(true);
                scrollToEnd();
              }}
              onBlur={() => setComposerFocused(false)}
              onSubmitEditing={() => handleSend()}
              returnKeyType="send"
              placeholder="Ex: comprei pizza 85 ou qual nosso saldo?"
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
                color={linkFieldOpen ? greenInk : palette.textSecondary}
                strokeWidth={2}
              />
            </PressableScale>
          </View>

          <PressableScale
            onPress={() => handleSend()}
            disabled={!inputText.trim()}
            dimOnDisabled={false}
            accessibilityLabel="Enviar mensagem no chat da família"
            style={[
              styles.sendBtn,
              {
                backgroundColor: inputText.trim() ? FAMILY_GREEN_FILL : palette.bgSubtle,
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0 },
  messageList: { flex: 1, minHeight: 0 },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  clearLabel: { fontFamily: FontFamily.semiBold, fontSize: 11 },
  suggestionsWrap: { borderBottomWidth: 1, paddingVertical: 8, flexShrink: 0 },
  suggestionsContent: { paddingHorizontal: 14, gap: 8 },
  suggestionChip: {
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  suggestionText: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  chatList: { padding: 14, gap: 12, flexGrow: 1 },
  userRow: { alignItems: 'flex-end' },
  userBubble: {
    maxWidth: '82%',
    borderRadius: Radii.lg,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userText: { fontFamily: FontFamily.medium, fontSize: 14, lineHeight: 20 },
  assistantRow: { alignItems: 'flex-start' },
  assistantBubble: {
    maxWidth: '88%',
    borderRadius: Radii.lg,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  assistantText: { fontFamily: FontFamily.medium, fontSize: 14, lineHeight: 20 },
  receiptCard: {
    width: '100%',
    maxWidth: 420,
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
  statusChipText: { fontFamily: FontFamily.bold, fontSize: 11 },
  catChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radii.pill },
  catChipText: { fontFamily: FontFamily.bold, fontSize: 11, color: '#FFFFFF' },
  receiptMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  receiptTitleCol: { flex: 1, gap: 2 },
  receiptTitle: { fontFamily: FontFamily.bold, fontSize: 15 },
  receiptMeta: { fontFamily: FontFamily.medium, fontSize: 12 },
  receiptAmount: { fontFamily: FontFamily.extraBold, fontSize: 16, fontVariant: ['tabular-nums'] },
  productLinkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  linkLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkDomain: { flex: 1, fontFamily: FontFamily.medium, fontSize: 12 },
  linkRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  openText: { fontFamily: FontFamily.bold, fontSize: 12 },
  addLinkPrompt: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 2 },
  addLinkPromptText: { fontFamily: FontFamily.medium, fontSize: 12 },
  receiptActions: {
    flexDirection: 'row',
    gap: 18,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  actionLinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionLinkLabel: { fontFamily: FontFamily.bold, fontSize: 12 },
  queryTitle: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.7 },
  queryValue: { fontFamily: FontFamily.extraBold, fontSize: 24, fontVariant: ['tabular-nums'] },
  querySub: { fontFamily: FontFamily.medium, fontSize: 12 },
  queryList: { borderTopWidth: 1, paddingTop: 8, gap: 6 },
  queryItemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  queryItemLabel: { flex: 1, fontFamily: FontFamily.medium, fontSize: 13 },
  queryItemAmt: { fontFamily: FontFamily.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  toastText: { fontFamily: FontFamily.bold, fontSize: 12, color: '#FFFFFF' },
  optionalLinkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    flexShrink: 0,
  },
  optionalLinkInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.medium,
    fontSize: 16,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    flexShrink: 0,
  },
  inputPill: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.medium,
    fontSize: 16,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  linkToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
