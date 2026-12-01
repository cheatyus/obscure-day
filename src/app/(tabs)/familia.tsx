import {
  BarChart2,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  ExternalLink,
  LayoutGrid,
  Link2,
  LogOut,
  MessageCircle,
  Plus,
  ReceiptText,
  RefreshCw,
  Repeat,
  Share2,
  ShieldCheck,
  Tag,
  Target,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { PressableScale } from '@/components/PressableScale';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { FamilyAnalyticsView } from '@/components/family/FamilyAnalyticsView';
import { FamilyCategoriesView } from '@/components/family/FamilyCategoriesView';
import { FamilyChatView } from '@/components/family/FamilyChatView';
import { FamilyFixedView } from '@/components/family/FamilyFixedView';
import { FamilyGoalsView } from '@/components/family/FamilyGoalsView';
import {
  FamilyHistoryView,
  type FamilyHistoryFilter,
} from '@/components/family/FamilyHistoryView';
import { FamilyInstallmentsView } from '@/components/family/FamilyInstallmentsView';
import { FamilyOverviewView } from '@/components/family/FamilyOverviewView';
import { FontFamily, Radii } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';
import { getCategoryMeta } from '@/data/categories';
import { computeFamilyMetrics } from '@/services/familyCalculations';
import {
  buildAppInviteUrl,
  buildWebInviteUrl,
  extractInviteCodeFromInput,
} from '@/services/familyInviteLink';
import type {
  CategoryId,
  FamilyInvitePreview,
  FamilyTransaction,
  PeriodFilter,
  Transaction,
  TransactionType,
} from '@/types/finance';
import {
  formatShortDateBR,
  formatSignedBRL,
  pluralizePt,
  sanitizeExternalUrl,
} from '@/utils/formatters';

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  this_month: 'Este mês',
  last_month: 'Mês anterior',
  last_3_months: 'Últimos 3 meses',
  all: 'Todo o período',
};

type FamilySectionId =
  | 'overview'
  | 'chat'
  | 'history'
  | 'analytics'
  | 'fixed'
  | 'goals'
  | 'categories'
  | 'installments';

const FAMILY_SECTIONS: Array<{
  id: FamilySectionId;
  label: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { id: 'overview', label: 'Visão Geral', Icon: LayoutGrid },
  { id: 'chat', label: 'Chat IA', Icon: MessageCircle },
  { id: 'history', label: 'Histórico', Icon: ReceiptText },
  { id: 'analytics', label: 'Análises', Icon: BarChart2 },
  { id: 'fixed', label: 'Fixos', Icon: Repeat },
  { id: 'goals', label: 'Metas', Icon: Target },
  { id: 'categories', label: 'Categorias', Icon: Tag },
  { id: 'installments', label: 'Parcelamentos', Icon: CreditCard },
];

export default function FamiliaScreen() {
  const {
    palette,
    snapshot,
    period,
    setPeriod,
    currentUid,
    familyMembers,
    familyTransactions,
    familyGoals,
    familyRecurringItems,
    familySyncStatus,
    familyError,
    pendingInviteCode,
    setPendingInviteCode,
    previewInvite,
    createFamily,
    joinFamily,
    syncFamilyNow,
    regenerateInviteLink,
    leaveFamily,
  } = useFinance();

  const family = snapshot.family;

  // Onboarding / Invite states
  const [familyNameDraft, setFamilyNameDraft] = useState('Nossa Família');
  const [memberNameDraft, setMemberNameDraft] = useState(snapshot.preferences.userName || 'Você');
  const [inviteInput, setInviteInput] = useState('');
  const [invitePreview, setInvitePreview] = useState<FamilyInvitePreview | null>(null);
  const [loadingInvitePreview, setLoadingInvitePreview] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  // Dashboard navigation & filter states
  const [activeSection, setActiveSection] = useState<FamilySectionId>('overview');
  const [selectedMemberUid, setSelectedMemberUid] = useState<string | 'all'>('all');
  const [historyFilter, setHistoryFilter] = useState<FamilyHistoryFilter>('all');
  const [historyCategoryId, setHistoryCategoryId] = useState<CategoryId | null>(null);
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [inviteBoxExpanded, setInviteBoxExpanded] = useState(false);

  // Modals
  const [editingOwnTx, setEditingOwnTx] = useState<Transaction | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [viewingPartnerTx, setViewingPartnerTx] = useState<FamilyTransaction | null>(null);

  useEffect(() => {
    setMemberNameDraft((prev) =>
      prev === 'Você' && snapshot.preferences.userName ? snapshot.preferences.userName : prev,
    );
  }, [snapshot.preferences.userName]);

  useEffect(() => {
    if (family && familyMembers.length <= 1) {
      setInviteBoxExpanded(true);
    }
  }, [family, familyMembers.length]);

  useEffect(() => {
    if (!noticeText) return;
    const t = setTimeout(() => setNoticeText(null), 2800);
    return () => clearTimeout(t);
  }, [noticeText]);

  // Load invite preview automatically whenever a deep-link invite code arrives
  useEffect(() => {
    if (!pendingInviteCode) {
      setInvitePreview(null);
      return;
    }
    let active = true;
    setLoadingInvitePreview(true);
    setActionError(null);
    previewInvite(pendingInviteCode)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setActionError('Convite não encontrado ou já foi desativado.');
          setInvitePreview(null);
        } else {
          setInvitePreview(res);
        }
      })
      .catch((err) => {
        if (!active) return;
        setActionError(err instanceof Error ? err.message : 'Erro ao carregar convite.');
        setInvitePreview(null);
      })
      .finally(() => {
        if (active) setLoadingInvitePreview(false);
      });
    return () => {
      active = false;
    };
  }, [pendingInviteCode, previewInvite]);

  // Reset selected member if that member left
  useEffect(() => {
    if (
      selectedMemberUid !== 'all' &&
      familyMembers.length > 0 &&
      !familyMembers.some((m) => m.uid === selectedMemberUid)
    ) {
      setSelectedMemberUid('all');
    }
  }, [familyMembers, selectedMemberUid]);

  const familyMetrics = useMemo(
    () =>
      computeFamilyMetrics(
        familyMembers,
        familyTransactions,
        period,
        selectedMemberUid,
        new Date(),
        familyGoals,
        familyRecurringItems,
      ),
    [familyMembers, familyTransactions, period, selectedMemberUid, familyGoals, familyRecurringItems],
  );

  const memberColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of familyMetrics.memberSummaries) {
      map.set(m.uid, m.accentColor);
    }
    return map;
  }, [familyMetrics.memberSummaries]);

  const allScopedTxsSorted = useMemo(() => {
    return familyTransactions
      .filter((tx) => selectedMemberUid === 'all' || tx.ownerUid === selectedMemberUid)
      .sort((a, b) => {
        if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? 1 : -1;
        return a.createdAt < b.createdAt ? 1 : -1;
      });
  }, [familyTransactions, selectedMemberUid]);

  const activeScopeName = useMemo(() => {
    if (selectedMemberUid === 'all') return 'Todos juntos';
    return (
      familyMetrics.memberSummaries.find((m) => m.uid === selectedMemberUid)?.name ??
      'Membro'
    );
  }, [selectedMemberUid, familyMetrics.memberSummaries]);

  const webInviteUrl = family ? buildWebInviteUrl(family.inviteCode) : '';
  const appInviteUrl = family ? buildAppInviteUrl(family.inviteCode) : '';

  const handleCopyInvite = async () => {
    if (!family) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(webInviteUrl);
        setNoticeText('Link de convite copiado!');
        return;
      } catch {
        // Fallback to Share API
      }
    }
    await Share.share({
      title: `Convite • ${family.familyName}`,
      message: `Entre na minha família "${family.familyName}" no Obscure Day:\n\nWeb / iPhone / Android:\n${webInviteUrl}\n\nLink direto do app:\n${appInviteUrl}\n\nCódigo manual: ${family.inviteCode}`,
      url: webInviteUrl,
    });
  };

  const handleShareInvite = async () => {
    if (!family) return;
    await Share.share({
      title: `Convite para ${family.familyName}`,
      message: `Vem acompanhar nossos gastos e ganhos juntos no Obscure Day (${family.familyName})!\n\nLink do convite:\n${webInviteUrl}\n\nApp (Android/iOS):\n${appInviteUrl}\n\nCódigo: ${family.inviteCode}`,
      url: webInviteUrl,
    });
  };

  const handleCreateFamily = async () => {
    setActionError(null);
    const cleanFam = familyNameDraft.trim();
    const cleanName = memberNameDraft.trim();
    if (!cleanFam) {
      setActionError('Dê um nome para a família (ex: Nossa Casa).');
      return;
    }
    if (!cleanName) {
      setActionError('Informe como seu nome vai aparecer para os membros.');
      return;
    }
    setSubmittingAction(true);
    try {
      await createFamily(cleanFam, cleanName);
      setInviteBoxExpanded(true);
      setNoticeText('Família criada e seus dados locais sincronizados!');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao criar família.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleLookupManualInvite = () => {
    setActionError(null);
    const code = extractInviteCodeFromInput(inviteInput);
    if (!code) {
      setActionError('Cole um link de convite válido ou código de 12 a 32 caracteres.');
      return;
    }
    setPendingInviteCode(code);
  };

  const handleAcceptInvite = async () => {
    if (!pendingInviteCode) return;
    setActionError(null);
    const cleanName = memberNameDraft.trim() || 'Membro';
    setSubmittingAction(true);
    try {
      await joinFamily(pendingInviteCode, cleanName);
      setInvitePreview(null);
      setInviteInput('');
      setNoticeText('Você entrou na família! Dados locais mantidos e somados.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao entrar na família.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRegenerateInvite = async () => {
    setActionError(null);
    setSubmittingAction(true);
    try {
      await regenerateInviteLink();
      setNoticeText('Novo link de invite gerado (link antigo desativado).');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível gerar novo link.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleLeaveFamily = () => {
    const runLeave = () => {
      void leaveFamily().then(() => {
        setNoticeText('Você saiu da família. Seu histórico pessoal local foi preservado.');
      });
    };
    if (Platform.OS === 'web') {
      runLeave();
      return;
    }
    Alert.alert(
      'Sair da família',
      'Seus lançamentos locais em Início, Histórico e Análises NÃO serão apagados. Apenas removerá o vínculo com esta família.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair da família', style: 'destructive', onPress: runLeave },
      ],
    );
  };

  const handleTxPress = (tx: FamilyTransaction) => {
    if (currentUid && tx.ownerUid === currentUid) {
      const localMatch = snapshot.transactions.find((t) => t.id === tx.originalTxId);
      if (localMatch) {
        setEditingOwnTx(localMatch);
        setModalDefaultType(localMatch.type);
        setEditModalVisible(true);
        return;
      }
    }
    setViewingPartnerTx(tx);
  };

  const openNewTx = (defaultType: TransactionType = 'expense') => {
    setEditingOwnTx(null);
    setModalDefaultType(defaultType);
    setEditModalVisible(true);
  };

  const syncLabel =
    familySyncStatus === 'live'
      ? 'Ao vivo'
      : familySyncStatus === 'syncing'
        ? 'Sincronizando...'
        : familySyncStatus === 'error'
          ? 'Sem conexão'
          : 'Conectando...';

  const syncColor =
    familySyncStatus === 'live'
      ? palette.brandGreenText
      : familySyncStatus === 'error'
        ? palette.brandCoralText
        : palette.textSecondary;

  const renderFamilyControlsBlock = (showPeriodDropdown: boolean) => (
    <View style={styles.controlsBlock}>
      {/* Member Scope Switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.memberChipsRow}>
        <PressableScale
          onPress={() => setSelectedMemberUid('all')}
          style={[
            styles.memberChip,
            {
              backgroundColor:
                selectedMemberUid === 'all' ? palette.brandGreen : palette.bgSurface,
              borderColor:
                selectedMemberUid === 'all' ? palette.brandGreen : palette.borderSubtle,
            },
          ]}>
          <Users
            size={14}
            color={selectedMemberUid === 'all' ? '#FFFFFF' : palette.textSecondary}
          />
          <Text
            style={[
              styles.memberChipText,
              { color: selectedMemberUid === 'all' ? '#FFFFFF' : palette.textPrimary },
            ]}>
            Todos juntos ({familyMetrics.memberSummaries.length || 1})
          </Text>
        </PressableScale>

        {familyMetrics.memberSummaries.map((m) => {
          const active = selectedMemberUid === m.uid;
          const isSelf = currentUid === m.uid;
          return (
            <PressableScale
              key={m.uid}
              onPress={() => setSelectedMemberUid(m.uid)}
              style={[
                styles.memberChip,
                {
                  backgroundColor: active ? palette.brandGreen : palette.bgSurface,
                  borderColor: active ? palette.brandGreen : palette.borderSubtle,
                },
              ]}>
              <View
                style={[
                  styles.memberChipDot,
                  { backgroundColor: active ? '#FFFFFF' : m.accentColor },
                ]}
              />
              <Text
                style={[
                  styles.memberChipText,
                  { color: active ? '#FFFFFF' : palette.textPrimary },
                ]}>
                {m.name}
                {isSelf ? ' (você)' : ''}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {/* Sub-Module Tabs (Mirrors entire Solo App inside Família) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.sectionTabsRow}>
        {FAMILY_SECTIONS.map(({ id, label, Icon }) => {
          const active = activeSection === id;
          return (
            <PressableScale
              key={id}
              onPress={() => {
                setPeriodMenuOpen(false);
                setActiveSection(id);
              }}
              style={[
                styles.sectionTabPill,
                {
                  backgroundColor: active ? palette.brandForest : palette.bgSurface,
                  borderColor: active ? palette.brandForest : palette.borderSubtle,
                },
              ]}>
              <Icon
                size={14}
                color={active ? '#FFFFFF' : palette.textSecondary}
                strokeWidth={2.1}
              />
              <Text
                style={[
                  styles.sectionTabText,
                  { color: active ? '#FFFFFF' : palette.textPrimary },
                ]}>
                {label}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {showPeriodDropdown ? (
        <View style={styles.periodWrap}>
          <PressableScale
            onPress={() => setPeriodMenuOpen((o) => !o)}
            style={[
              styles.periodPill,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Filtrar período: ${PERIOD_LABELS[period]}`}>
            <Calendar size={15} color={palette.textSecondary} />
            <Text style={[styles.periodText, { color: palette.textPrimary }]}>
              {PERIOD_LABELS[period]}
            </Text>
            <ChevronDown size={15} color={palette.textSecondary} />
          </PressableScale>

          {periodMenuOpen ? (
            <View
              style={[
                styles.periodDropdown,
                { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
              ]}>
              {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((key) => {
                const selected = key === period;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setPeriod(key);
                      setPeriodMenuOpen(false);
                    }}
                    style={[
                      styles.periodOption,
                      selected && { backgroundColor: palette.brandGreenSoft },
                    ]}>
                    <Text
                      style={[
                        styles.periodOptionText,
                        {
                          color: selected ? palette.brandGreenText : palette.textPrimary,
                          fontFamily: selected ? FontFamily.bold : FontFamily.medium,
                        },
                      ]}>
                      {PERIOD_LABELS[key]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const renderFamilyHeaderCard = () => {
    if (!family) return null;
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}>
        <View style={styles.rowBetween}>
          <View style={styles.famHeaderLeft}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              {family.familyName}
            </Text>
            <View style={styles.syncMetaRow}>
              <View style={[styles.syncDot, { backgroundColor: syncColor }]} />
              <Text style={[styles.syncLabel, { color: syncColor }]}>{syncLabel}</Text>
              <Text style={[styles.syncLabel, { color: palette.textMuted }]}>
                • {pluralizePt(familyMembers.length || 1, 'membro', 'membros')}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <PressableScale
              onPress={() => void syncFamilyNow()}
              accessibilityLabel="Sincronizar família agora"
              style={[
                styles.smallIconBtn,
                { backgroundColor: palette.bgSubtle, borderColor: palette.borderSubtle },
              ]}>
              <RefreshCw size={15} color={palette.textPrimary} />
            </PressableScale>
            <PressableScale
              onPress={() => setInviteBoxExpanded((v) => !v)}
              accessibilityLabel="Mostrar ou ocultar link de convite"
              style={[
                styles.smallIconBtn,
                {
                  backgroundColor: inviteBoxExpanded ? palette.brandGreenSoft : palette.bgSubtle,
                  borderColor: inviteBoxExpanded ? palette.brandGreen : palette.borderSubtle,
                },
              ]}>
              <UserPlus size={15} color={palette.brandGreenText} />
            </PressableScale>
          </View>
        </View>

        {inviteBoxExpanded ? (
          <View
            style={[
              styles.inviteDrawer,
              { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
            ]}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              LINK DE INVITE (WEB, APK E IPA)
            </Text>
            <Text selectable numberOfLines={2} style={[styles.inviteUrlText, { color: palette.textPrimary }]}>
              {webInviteUrl}
            </Text>
            <Text selectable style={[styles.codeText, { color: palette.textMuted }]}>
              Código direto no app: {family.inviteCode}
            </Text>

            <View style={styles.inviteBtnRow}>
              <PressableScale
                onPress={() => void handleCopyInvite()}
                style={[styles.inviteActionBtn, { backgroundColor: palette.brandGreen }]}>
                <Copy size={14} color="#FFFFFF" />
                <Text style={styles.inviteActionText}>Copiar link</Text>
              </PressableScale>
              <PressableScale
                onPress={() => void handleShareInvite()}
                style={[styles.inviteActionBtn, { backgroundColor: palette.bgSubtle }]}>
                <Share2 size={14} color={palette.textPrimary} />
                <Text style={[styles.inviteActionAltText, { color: palette.textPrimary }]}>
                  Convidar
                </Text>
              </PressableScale>
            </View>

            <View style={styles.inviteFooterRow}>
              {family.role === 'owner' ? (
                <PressableScale
                  onPress={() => void handleRegenerateInvite()}
                  disabled={submittingAction}>
                  <Text style={[styles.textAction, { color: palette.textSecondary }]}>
                    Gerar novo link
                  </Text>
                </PressableScale>
              ) : (
                <View />
              )}
              <PressableScale onPress={handleLeaveFamily}>
                <View style={styles.leaveRow}>
                  <LogOut size={13} color={palette.brandCoralText} />
                  <Text style={[styles.textAction, { color: palette.brandCoralText }]}>
                    Sair da família
                  </Text>
                </View>
              </PressableScale>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <AppHeader
        title="Família"
        rightSlot={
          family ? (
            <PressableScale
              onPress={() => openNewTx('expense')}
              accessibilityLabel="Adicionar lançamento na família"
              style={[styles.headerPlusBtn, { backgroundColor: palette.brandGreen }]}>
              <Plus size={20} color="#FFFFFF" strokeWidth={2.3} />
            </PressableScale>
          ) : undefined
        }
      />

      {family && activeSection === 'chat' ? (
        <View style={styles.chatScreenContainer}>
          <View style={styles.chatTopWrap}>
            <View style={styles.maxCol}>
              {noticeText ? (
                <View
                  style={[
                    styles.banner,
                    { backgroundColor: palette.brandGreenSoft, borderColor: palette.brandGreen },
                  ]}>
                  <Check size={16} color={palette.brandGreenText} />
                  <Text style={[styles.bannerText, { color: palette.brandGreenText }]}>
                    {noticeText}
                  </Text>
                </View>
              ) : null}
              {renderFamilyControlsBlock(false)}
            </View>
          </View>
          <View style={styles.chatBodyWrap}>
            <FamilyChatView
              scopeMemberUid={selectedMemberUid}
              activeScopeName={activeScopeName}
              familyMetrics={familyMetrics}
            />
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.maxCol}>
            {noticeText ? (
              <View
                style={[
                  styles.banner,
                  { backgroundColor: palette.brandGreenSoft, borderColor: palette.brandGreen },
                ]}>
                <Check size={16} color={palette.brandGreenText} />
                <Text style={[styles.bannerText, { color: palette.brandGreenText }]}>
                  {noticeText}
                </Text>
              </View>
            ) : null}

            {actionError || familyError ? (
              <View
                style={[
                  styles.banner,
                  { backgroundColor: palette.brandCoralSoft, borderColor: palette.brandCoral },
                ]}>
                <X size={16} color={palette.brandCoralText} />
                <Text style={[styles.bannerText, { color: palette.brandCoralText }]}>
                  {actionError || familyError}
                </Text>
              </View>
            ) : null}

            {/* Pending Invite Acceptance Card */}
            {pendingInviteCode ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.bgSurface, borderColor: palette.brandGreen },
                ]}>
                <View style={styles.rowBetween}>
                  <View style={styles.titleIconRow}>
                    <UserPlus size={18} color={palette.brandGreenText} />
                    <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                      Convite para Família
                    </Text>
                  </View>
                  <PressableScale
                    onPress={() => {
                      setPendingInviteCode(null);
                      setInvitePreview(null);
                    }}
                    accessibilityLabel="Fechar convite">
                    <X size={18} color={palette.textSecondary} />
                  </PressableScale>
                </View>

                {loadingInvitePreview ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color={palette.brandGreen} />
                    <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                      Verificando convite...
                    </Text>
                  </View>
                ) : invitePreview ? (
                  <>
                    <View
                      style={[
                        styles.inviteSummaryBox,
                        { backgroundColor: palette.bgSubtle, borderColor: palette.borderSubtle },
                      ]}>
                      <Text style={[styles.inviteFamName, { color: palette.textPrimary }]}>
                        {invitePreview.familyName}
                      </Text>
                      <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                        Convite enviado por {invitePreview.inviterName}
                      </Text>
                    </View>

                    <View
                      style={[styles.isolationNote, { backgroundColor: palette.brandGreenSoft }]}>
                      <ShieldCheck size={15} color={palette.brandGreenText} />
                      <Text style={[styles.isolationText, { color: palette.brandGreenText }]}>
                        {snapshot.transactions.length > 0
                          ? `Seus ${pluralizePt(snapshot.transactions.length, 'lançamento local', 'lançamentos locais')} continuam salvos só para você fora daqui e vão se somar nesta aba.`
                          : 'Sua aba pessoal local continua separada. Tudo que você registrar aqui ou no Chat aparece junto na Família.'}
                      </Text>
                    </View>

                    <View style={styles.field}>
                      <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                        Como seu nome aparecerá na família
                      </Text>
                      <TextInput
                        value={memberNameDraft}
                        onChangeText={setMemberNameDraft}
                        placeholder="Ex: Maria, João, Namorada..."
                        placeholderTextColor={palette.textMuted}
                        maxLength={40}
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

                    <PressableScale
                      onPress={handleAcceptInvite}
                      disabled={submittingAction}
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: palette.brandGreen, opacity: submittingAction ? 0.65 : 1 },
                      ]}>
                      {submittingAction ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.primaryBtnText}>
                          Aceitar convite e juntar dados
                        </Text>
                      )}
                    </PressableScale>
                  </>
                ) : (
                  <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                    Não foi possível carregar este convite. Confira se o link está completo ou peça um novo invite.
                  </Text>
                )}
              </View>
            ) : null}

            {!family ? (
              <>
                <View
                  style={[
                    styles.card,
                    { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                  ]}>
                  <View style={styles.titleIconRow}>
                    <Users size={18} color={palette.brandGreenText} />
                    <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                      Montar Família Compartilhada
                    </Text>
                  </View>
                  <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                    Crie um espaço conjunto com sua namorada ou família. Fora desta aba, seus gastos locais continuam 100% individuais — aqui vocês enxergam tudo somado e separado por pessoa em tempo real.
                  </Text>

                  <View style={styles.field}>
                    <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                      Nome da família ou casa
                    </Text>
                    <TextInput
                      value={familyNameDraft}
                      onChangeText={setFamilyNameDraft}
                      placeholder="Ex: Nossa Casa, Família Silva..."
                      placeholderTextColor={palette.textMuted}
                      maxLength={60}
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

                  <View style={styles.field}>
                    <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                      Seu nome na família
                    </Text>
                    <TextInput
                      value={memberNameDraft}
                      onChangeText={setMemberNameDraft}
                      placeholder="Seu nome"
                      placeholderTextColor={palette.textMuted}
                      maxLength={40}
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

                  <PressableScale
                    onPress={handleCreateFamily}
                    disabled={submittingAction}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: palette.brandGreen, opacity: submittingAction ? 0.65 : 1 },
                    ]}>
                    {submittingAction ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <UserPlus size={16} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>
                          Criar família e gerar link de invite
                        </Text>
                      </>
                    )}
                  </PressableScale>
                </View>

                <View
                  style={[
                    styles.card,
                    { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                  ]}>
                  <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                    Já recebeu um convite?
                  </Text>
                  <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                    Cole o link enviado no WhatsApp/Discord ou o código de convite abaixo.
                  </Text>
                  <TextInput
                    value={inviteInput}
                    onChangeText={setInviteInput}
                    placeholder="https://cheatyus.github.io/obscure-day/?invite=..."
                    placeholderTextColor={palette.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.input,
                      {
                        color: palette.textPrimary,
                        backgroundColor: palette.bgCanvas,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  />
                  <PressableScale
                    onPress={handleLookupManualInvite}
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: palette.bgSubtle, borderColor: palette.borderSubtle },
                    ]}>
                    <Link2 size={16} color={palette.textPrimary} />
                    <Text style={[styles.secondaryBtnText, { color: palette.textPrimary }]}>
                      Abrir convite
                    </Text>
                  </PressableScale>
                </View>
              </>
            ) : (
              <>
                {renderFamilyHeaderCard()}

                {renderFamilyControlsBlock(
                  activeSection === 'overview' || activeSection === 'analytics',
                )}

                {activeSection === 'overview' ? (
                  <FamilyOverviewView
                    familyMetrics={familyMetrics}
                    selectedMemberUid={selectedMemberUid}
                    activeScopeName={activeScopeName}
                    currentUid={currentUid}
                    memberColorMap={memberColorMap}
                    onSelectMember={setSelectedMemberUid}
                    onOpenChat={() => setActiveSection('chat')}
                    onOpenHistory={(filter = 'all', categoryId = null) => {
                      setHistoryFilter(filter);
                      setHistoryCategoryId(categoryId);
                      setActiveSection('history');
                    }}
                    onOpenAnalytics={() => setActiveSection('analytics')}
                    onPressTransaction={handleTxPress}
                    onOpenNewTransaction={openNewTx}
                  />
                ) : null}

                {activeSection === 'history' ? (
                  <FamilyHistoryView
                    transactions={allScopedTxsSorted}
                    activeScopeName={activeScopeName}
                    currentUid={currentUid}
                    memberColorMap={memberColorMap}
                    filter={historyFilter}
                    onChangeFilter={setHistoryFilter}
                    selectedCategory={historyCategoryId}
                    onClearCategory={() => setHistoryCategoryId(null)}
                    onPressTransaction={handleTxPress}
                  />
                ) : null}

                {activeSection === 'analytics' ? (
                  <FamilyAnalyticsView
                    familyMetrics={familyMetrics}
                    selectedMemberUid={selectedMemberUid}
                    activeScopeName={activeScopeName}
                    currentUid={currentUid}
                    onSelectMember={setSelectedMemberUid}
                    onOpenCategoryHistory={(catId) => {
                      setHistoryFilter('expense');
                      setHistoryCategoryId(catId);
                      setActiveSection('history');
                    }}
                  />
                ) : null}

                {activeSection === 'fixed' ? (
                  <FamilyFixedView
                    items={familyMetrics.scopedRecurringItems}
                    totalExpense={familyMetrics.totalRecurringExpense}
                    totalIncome={familyMetrics.totalRecurringIncome}
                    activeScopeName={activeScopeName}
                    currentUid={currentUid}
                    memberColorMap={memberColorMap}
                  />
                ) : null}

                {activeSection === 'goals' ? (
                  <FamilyGoalsView
                    goals={familyMetrics.scopedGoals}
                    totalSaved={familyMetrics.totalGoalsSaved}
                    totalTarget={familyMetrics.totalGoalsTarget}
                    totalCount={familyMetrics.totalGoalsCount}
                    activeScopeName={activeScopeName}
                    currentUid={currentUid}
                    memberColorMap={memberColorMap}
                  />
                ) : null}

                {activeSection === 'categories' ? (
                  <FamilyCategoriesView
                    transactions={allScopedTxsSorted}
                    selectedMemberUid={selectedMemberUid}
                    activeScopeName={activeScopeName}
                    onSelectCategory={(catId) => {
                      setHistoryFilter('all');
                      setHistoryCategoryId(catId);
                      setActiveSection('history');
                    }}
                  />
                ) : null}

                {activeSection === 'installments' ? (
                  <FamilyInstallmentsView
                    transactions={familyTransactions}
                    selectedMemberUid={selectedMemberUid}
                    activeScopeName={activeScopeName}
                    currentUid={currentUid}
                    memberColorMap={memberColorMap}
                    onPressTransaction={handleTxPress}
                  />
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      )}

      {/* Edit/Create own transaction (automatically syncs local + family) */}
      <TransactionEditModal
        visible={editModalVisible}
        transaction={editingOwnTx}
        defaultType={modalDefaultType}
        onClose={() => {
          setEditModalVisible(false);
          setEditingOwnTx(null);
        }}
      />

      {/* Read-only detail modal for partner's transactions */}
      <Modal
        visible={Boolean(viewingPartnerTx)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingPartnerTx(null)}>
        <View style={[styles.partnerBackdrop, { backgroundColor: palette.overlayBackdrop }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setViewingPartnerTx(null)}
          />
          {viewingPartnerTx ? (
            <View
              style={[
                styles.partnerSheet,
                { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
              ]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                  Detalhes do membro
                </Text>
                <PressableScale onPress={() => setViewingPartnerTx(null)}>
                  <X size={20} color={palette.textSecondary} />
                </PressableScale>
              </View>

              <Text style={[styles.partnerTitle, { color: palette.textPrimary }]}>
                {viewingPartnerTx.merchant
                  ? `${viewingPartnerTx.title} (${viewingPartnerTx.merchant})`
                  : viewingPartnerTx.title}
              </Text>

              <Text
                style={[
                  styles.partnerAmount,
                  {
                    color:
                      viewingPartnerTx.type === 'income'
                        ? palette.brandGreenText
                        : palette.brandCoralText,
                  },
                ]}>
                {formatSignedBRL(viewingPartnerTx.amount, viewingPartnerTx.type)}
              </Text>

              <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                Registrado por {viewingPartnerTx.ownerName} •{' '}
                {formatShortDateBR(viewingPartnerTx.dateISO)} •{' '}
                {getCategoryMeta(viewingPartnerTx.categoryId).label} •{' '}
                {viewingPartnerTx.paymentMethod}
              </Text>

              {sanitizeExternalUrl(viewingPartnerTx.productUrl) ? (
                <PressableScale
                  onPress={() => {
                    const safe = sanitizeExternalUrl(viewingPartnerTx.productUrl);
                    if (safe) void Linking.openURL(safe);
                  }}
                  style={[styles.primaryBtn, { backgroundColor: palette.brandGreen }]}>
                  <ExternalLink size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Abrir link do produto</Text>
                </PressableScale>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    alignItems: 'center',
  },
  chatScreenContainer: { flex: 1 },
  chatTopWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, alignItems: 'center' },
  chatBodyWrap: { flex: 1 },
  maxCol: { width: '100%', maxWidth: 520, gap: 14 },
  headerPlusBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerText: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 13, lineHeight: 18 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 16, gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleIconRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontFamily: FontFamily.extraBold, fontSize: 17, letterSpacing: -0.2 },
  sectionLabel: { fontFamily: FontFamily.bold, fontSize: 11, letterSpacing: 0.7 },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 13, lineHeight: 19 },
  field: { gap: 6 },
  inputLabel: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  input: {
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  primaryBtn: {
    height: 46,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#FFFFFF' },
  secondaryBtn: {
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  secondaryBtnText: { fontFamily: FontFamily.bold, fontSize: 14 },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  inviteSummaryBox: { borderRadius: Radii.md, borderWidth: 1, padding: 12, gap: 4 },
  inviteFamName: { fontFamily: FontFamily.extraBold, fontSize: 16 },
  isolationNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: Radii.md,
    padding: 10,
  },
  isolationText: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 12, lineHeight: 17 },
  famHeaderLeft: { flex: 1, gap: 4 },
  syncMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  syncDot: { width: 7, height: 7, borderRadius: Radii.pill },
  syncLabel: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  smallIconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteDrawer: { borderRadius: Radii.md, borderWidth: 1, padding: 12, gap: 8 },
  inviteUrlText: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 17 },
  codeText: { fontFamily: FontFamily.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  inviteBtnRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  inviteActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inviteActionText: { fontFamily: FontFamily.bold, fontSize: 13, color: '#FFFFFF' },
  inviteActionAltText: { fontFamily: FontFamily.bold, fontSize: 13 },
  inviteFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  textAction: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  leaveRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  controlsBlock: { gap: 10, zIndex: 20 },
  memberChipsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  memberChipDot: { width: 8, height: 8, borderRadius: Radii.pill },
  memberChipText: { fontFamily: FontFamily.bold, fontSize: 13 },
  sectionTabsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  sectionTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  sectionTabText: { fontFamily: FontFamily.bold, fontSize: 12 },
  periodWrap: { alignSelf: 'flex-start', position: 'relative', zIndex: 25 },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  periodText: { fontFamily: FontFamily.semiBold, fontSize: 13 },
  periodDropdown: {
    position: 'absolute',
    top: 44,
    left: 0,
    minWidth: 190,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 6,
    zIndex: 30,
  },
  periodOption: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: Radii.sm },
  periodOptionText: { fontSize: 13 },
  partnerBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  partnerSheet: {
    width: '100%',
    maxWidth: 440,
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  partnerTitle: { fontFamily: FontFamily.bold, fontSize: 18 },
  partnerAmount: { fontFamily: FontFamily.extraBold, fontSize: 24, fontVariant: ['tabular-nums'] },
});
