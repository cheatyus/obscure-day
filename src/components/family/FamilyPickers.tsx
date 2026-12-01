import {
  Check,
  ChevronRight,
  CreditCard,
  RefreshCw,
  Repeat,
  Tag,
  Target,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FAMILY_GREEN_FILL, getFamilyGreenInk } from '@/components/family/familyTheme';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import type { MemberPeriodSummary } from '@/services/familyCalculations';
import { formatBRL } from '@/utils/formatters';

export type PrimaryFamilyTab = 'overview' | 'chat' | 'history' | 'analytics';
export type ExtraFamilySection = 'fixed' | 'goals' | 'categories' | 'installments';
export type FamilySectionId = PrimaryFamilyTab | ExtraFamilySection;

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const PRIMARY_TABS: Array<{ id: PrimaryFamilyTab; label: string }> = [
  { id: 'overview', label: 'Resumo' },
  { id: 'chat', label: 'Chat IA' },
  { id: 'history', label: 'Histórico' },
  { id: 'analytics', label: 'Análises' },
];

interface FamilyUnderlineTabsProps {
  activeSection: FamilySectionId;
  onSelectPrimary: (tab: PrimaryFamilyTab) => void;
  onOpenMore: () => void;
}

/** Clean 5-slot underline bar across full viewport width (no clipped pill strip). */
export function FamilyUnderlineTabs({
  activeSection,
  onSelectPrimary,
  onOpenMore,
}: FamilyUnderlineTabsProps) {
  const { palette } = useFinance();
  const reduced = useReducedMotion();
  const [slots, setSlots] = useState<Record<string, { x: number; width: number }>>({});
  const activeKey =
    activeSection === 'fixed' ||
    activeSection === 'goals' ||
    activeSection === 'categories' ||
    activeSection === 'installments'
      ? 'more'
      : activeSection;

  const lineX = useSharedValue(0);
  const lineW = useSharedValue(0);

  useEffect(() => {
    const target = slots[activeKey];
    if (!target) return;
    if (reduced || lineW.get() === 0) {
      lineX.set(target.x);
      lineW.set(target.width);
    } else {
      lineX.set(withTiming(target.x, { duration: 190, easing: EASE_OUT }));
      lineW.set(withTiming(target.width, { duration: 190, easing: EASE_OUT }));
    }
  }, [activeKey, slots, reduced, lineX, lineW]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: lineX.get() }],
    width: lineW.get(),
  }));

  const recordSlot = (id: string, x: number, width: number) => {
    setSlots((prev) => {
      const cur = prev[id];
      if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) return prev;
      return { ...prev, [id]: { x, width } };
    });
  };

  return (
    <View style={[styles.tabBar, { borderBottomColor: palette.borderSubtle }]} accessibilityRole="tablist">
      {PRIMARY_TABS.map((t) => {
        const active = activeKey === t.id;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e) => recordSlot(t.id, e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
            onPress={() => onSelectPrimary(t.id)}
            style={styles.tabSlot}>
            <Text
              numberOfLines={1}
              style={[
                styles.tabText,
                {
                  color: active ? palette.textPrimary : palette.textSecondary,
                  fontFamily: active ? FontFamily.bold : FontFamily.semiBold,
                },
              ]}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mais módulos da família"
        onLayout={(e) => recordSlot('more', e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
        onPress={onOpenMore}
        style={styles.tabSlot}>
        <Text
          numberOfLines={1}
          style={[
            styles.tabText,
            {
              color: activeKey === 'more' ? palette.textPrimary : palette.textSecondary,
              fontFamily: activeKey === 'more' ? FontFamily.bold : FontFamily.semiBold,
            },
          ]}>
          Mais
        </Text>
      </Pressable>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.tabIndicator,
          { backgroundColor: FAMILY_GREEN_FILL },
          indicatorStyle,
        ]}
      />
    </View>
  );
}

interface MemberPickerModalProps {
  visible: boolean;
  onClose: () => void;
  selectedMemberUid: string | 'all';
  members: MemberPeriodSummary[];
  currentUid: string | null;
  combinedBalance: number;
  onSelect: (uid: string | 'all') => void;
}

export function FamilyMemberPickerModal({
  visible,
  onClose,
  selectedMemberUid,
  members,
  currentUid,
  combinedBalance,
  onSelect,
}: MemberPickerModalProps) {
  const { palette } = useFinance();
  const greenInk = getFamilyGreenInk(palette);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlayBackdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
              paddingBottom: Math.max(insets.bottom + 14, 20),
            },
          ]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>Visualizar dados de</Text>
            <PressableScale onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={palette.textSecondary} />
            </PressableScale>
          </View>

          <PressableScale
            onPress={() => {
              onSelect('all');
              onClose();
            }}
            style={[
              styles.optionRow,
              selectedMemberUid === 'all' && { backgroundColor: palette.brandGreenSoft },
            ]}>
            <View style={styles.optionLeft}>
              <Users size={18} color={greenInk} />
              <View>
                <Text style={[styles.optionTitle, { color: palette.textPrimary }]}>
                  Todos juntos ({members.length || 1})
                </Text>
                <Text style={[styles.optionSub, { color: palette.textSecondary }]}>
                  Saldo conjunto: {formatBRL(combinedBalance)}
                </Text>
              </View>
            </View>
            {selectedMemberUid === 'all' ? (
              <Check size={18} color={greenInk} strokeWidth={2.5} />
            ) : null}
          </PressableScale>

          {members.map((m) => {
            const active = selectedMemberUid === m.uid;
            const isSelf = currentUid === m.uid;
            return (
              <PressableScale
                key={m.uid}
                onPress={() => {
                  onSelect(m.uid);
                  onClose();
                }}
                style={[
                  styles.optionRow,
                  active && { backgroundColor: palette.brandGreenSoft },
                ]}>
                <View style={styles.optionLeft}>
                  <View style={[styles.dot, { backgroundColor: m.accentColor }]} />
                  <View>
                    <Text style={[styles.optionTitle, { color: palette.textPrimary }]}>
                      {m.name}
                      {isSelf ? ' (você)' : ''}
                    </Text>
                    <Text style={[styles.optionSub, { color: palette.textSecondary }]}>
                      +{formatBRL(m.incomeTotal)} • -{formatBRL(m.expenseTotal)}
                    </Text>
                  </View>
                </View>
                {active ? <Check size={18} color={greenInk} strokeWidth={2.5} /> : null}
              </PressableScale>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

interface FamilyMoreModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectSection: (section: ExtraFamilySection) => void;
  onOpenInvite: () => void;
  onSyncNow: () => void;
}

export function FamilyMoreModal({
  visible,
  onClose,
  onSelectSection,
  onOpenInvite,
  onSyncNow,
}: FamilyMoreModalProps) {
  const { palette } = useFinance();
  const greenInk = getFamilyGreenInk(palette);
  const insets = useSafeAreaInsets();

  const items: Array<{
    id: ExtraFamilySection;
    label: string;
    Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  }> = [
    { id: 'fixed', label: 'Fixos', Icon: Repeat },
    { id: 'goals', label: 'Metas & Investimentos', Icon: Target },
    { id: 'categories', label: 'Categorias', Icon: Tag },
    { id: 'installments', label: 'Parcelamentos', Icon: CreditCard },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlayBackdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
              paddingBottom: Math.max(insets.bottom + 14, 20),
            },
          ]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>Módulos da Família</Text>
            <PressableScale onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={palette.textSecondary} />
            </PressableScale>
          </View>

          {items.map(({ id, label, Icon }) => (
            <PressableScale
              key={id}
              onPress={() => {
                onClose();
                onSelectSection(id);
              }}
              style={styles.menuRow}>
              <View style={styles.optionLeft}>
                <Icon size={18} color={palette.textSecondary} strokeWidth={2} />
                <Text style={[styles.optionTitle, { color: palette.textPrimary }]}>{label}</Text>
              </View>
              <ChevronRight size={17} color={palette.textMuted} />
            </PressableScale>
          ))}

          <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

          <PressableScale
            onPress={() => {
              onClose();
              onOpenInvite();
            }}
            style={styles.menuRow}>
            <View style={styles.optionLeft}>
              <UserPlus size={18} color={getFamilyGreenInk(palette)} strokeWidth={2} />
              <Text style={[styles.optionTitle, { color: getFamilyGreenInk(palette) }]}>
                Convite e membros
              </Text>
            </View>
            <ChevronRight size={17} color={getFamilyGreenInk(palette)} />
          </PressableScale>

          <PressableScale
            onPress={() => {
              onClose();
              onSyncNow();
            }}
            style={styles.menuRow}>
            <View style={styles.optionLeft}>
              <RefreshCw size={18} color={palette.textSecondary} strokeWidth={2} />
              <Text style={[styles.optionTitle, { color: palette.textPrimary }]}>
                Sincronizar agora
              </Text>
            </View>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    position: 'relative',
  },
  tabSlot: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabText: {
    fontSize: 13,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    height: 2.5,
    borderRadius: Radii.pill,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetTitle: { fontFamily: FontFamily.extraBold, fontSize: 17 },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    gap: 10,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 8,
    borderRadius: Radii.md,
    gap: 10,
  },
  optionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  dot: { width: 12, height: 12, borderRadius: Radii.pill },
  optionTitle: { fontFamily: FontFamily.bold, fontSize: 14 },
  optionSub: { fontFamily: FontFamily.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  divider: { height: 1, marginVertical: 6 },
});
