import { Check, Copy, LogOut, RefreshCw, Share2, ShieldCheck, Users, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/PressableScale';
import { FontFamily, Radii } from '@/constants/theme';
import { FAMILY_GREEN_FILL, getFamilyGreenInk } from '@/components/family/familyTheme';
import { useFinance } from '@/context/FinanceContext';
import type { MemberPeriodSummary } from '@/services/familyCalculations';
import type { FamilyLocalMembership } from '@/types/finance';
import { formatBRL, pluralizePt } from '@/utils/formatters';

interface FamilyInviteModalProps {
  visible: boolean;
  onClose: () => void;
  family: FamilyLocalMembership;
  webInviteUrl: string;
  members: MemberPeriodSummary[];
  currentUid: string | null;
  submitting: boolean;
  onCopyInvite: () => Promise<void>;
  onShareInvite: () => Promise<void>;
  onRegenerateInvite: () => Promise<void>;
  onLeaveFamily: () => void;
}

export function FamilyInviteModal({
  visible,
  onClose,
  family,
  webInviteUrl,
  members,
  currentUid,
  submitting,
  onCopyInvite,
  onShareInvite,
  onRegenerateInvite,
  onLeaveFamily,
}: FamilyInviteModalProps) {
  const { palette } = useFinance();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);
  const greenInk = getFamilyGreenInk(palette);

  const handleCopy = async () => {
    await onCopyInvite();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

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
              paddingBottom: Math.max(insets.bottom + 16, 20),
            },
          ]}>
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Users size={18} color={greenInk} strokeWidth={2.2} />
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {family.familyName}
              </Text>
            </View>
            <PressableScale
              onPress={onClose}
              accessibilityLabel="Fechar convites"
              style={styles.closeBtn}>
              <X size={20} color={palette.textSecondary} />
            </PressableScale>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {/* Invite Link Section */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                LINK DE CONVITE
              </Text>
              <Text selectable numberOfLines={2} style={[styles.urlText, { color: palette.textPrimary }]}>
                {webInviteUrl}
              </Text>
              <Text selectable style={[styles.codeText, { color: palette.textSecondary }]}>
                Código: {family.inviteCode}
              </Text>

              <View style={styles.btnRow}>
                <PressableScale
                  onPress={() => void handleCopy()}
                  style={[styles.primaryBtn, { backgroundColor: FAMILY_GREEN_FILL }]}>
                  {copied ? (
                    <Check size={15} color="#FFFFFF" strokeWidth={2.4} />
                  ) : (
                    <Copy size={15} color="#FFFFFF" strokeWidth={2.2} />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {copied ? 'Copiado' : 'Copiar link'}
                  </Text>
                </PressableScale>

                <PressableScale
                  onPress={() => void onShareInvite()}
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
                  ]}>
                  <Share2 size={15} color={palette.textPrimary} strokeWidth={2.2} />
                  <Text style={[styles.secondaryBtnText, { color: palette.textPrimary }]}>
                    Compartilhar
                  </Text>
                </PressableScale>
              </View>

              {family.role === 'owner' ? (
                <PressableScale
                  onPress={() => void onRegenerateInvite()}
                  disabled={submitting}
                  style={styles.regenBtn}>
                  <RefreshCw size={13} color={palette.textSecondary} />
                  <Text style={[styles.regenText, { color: palette.textSecondary }]}>
                    Gerar novo código de convite
                  </Text>
                </PressableScale>
              ) : null}
            </View>

            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

            {/* Members Section */}
            <View style={styles.membersSection}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                MEMBROS ({members.length || 1})
              </Text>
              <View style={styles.membersList}>
                {members.map((m, idx) => {
                  const isSelf = currentUid === m.uid;
                  return (
                    <View
                      key={m.uid}
                      style={[
                        styles.memberRow,
                        idx < members.length - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: palette.borderSubtle,
                        },
                      ]}>
                      <View style={styles.memberLeft}>
                        <View
                          style={[styles.memberDot, { backgroundColor: m.accentColor }]}
                        />
                        <Text style={[styles.memberName, { color: palette.textPrimary }]}>
                          {m.name}
                          {isSelf ? ' (você)' : ''}
                        </Text>
                      </View>
                      <Text style={[styles.memberMeta, { color: palette.textSecondary }]}>
                        {pluralizePt(m.txCount, 'item', 'itens')} • {formatBRL(m.balance)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

            {/* Privacy + Leave Footer */}
            <View style={styles.privacyRow}>
              <ShieldCheck size={15} color={greenInk} />
              <Text style={[styles.privacyText, { color: palette.textSecondary }]}>
                Sair da família mantém seu histórico local no aparelho.
              </Text>
            </View>

            <PressableScale
              onPress={() => {
                onClose();
                onLeaveFamily();
              }}
              style={[styles.leaveBtn, { backgroundColor: palette.brandCoralSoft }]}>
              <LogOut size={15} color={palette.brandCoralText} />
              <Text style={[styles.leaveText, { color: palette.brandCoralText }]}>
                Sair da família
              </Text>
            </PressableScale>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '85%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: FontFamily.extraBold, fontSize: 18, letterSpacing: -0.2 },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  body: { gap: 14, paddingBottom: 8 },
  sectionBlock: { gap: 8 },
  divider: { height: 1 },
  membersList: { gap: 0 },
  label: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.7 },
  urlText: { fontFamily: FontFamily.medium, fontSize: 13, lineHeight: 18 },
  codeText: { fontFamily: FontFamily.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#FFFFFF' },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { fontFamily: FontFamily.bold, fontSize: 14 },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 36,
    marginTop: 2,
  },
  regenText: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  membersSection: { gap: 6 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    gap: 10,
  },
  memberLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  memberDot: { width: 9, height: 9, borderRadius: Radii.pill },
  memberName: { fontFamily: FontFamily.bold, fontSize: 14 },
  memberMeta: { fontFamily: FontFamily.semiBold, fontSize: 12, fontVariant: ['tabular-nums'] },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  privacyText: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 12 },
  leaveBtn: {
    minHeight: 46,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  leaveText: { fontFamily: FontFamily.bold, fontSize: 14 },
});
