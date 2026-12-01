import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ExternalLink,
  Link2,
  Plus,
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
import { FamilyInviteModal } from '@/components/family/FamilyInviteModal';
import { FamilyOverviewView } from '@/components/family/FamilyOverviewView';
import {
  FamilyMemberPickerModal,
  FamilyMoreModal,
  FamilyUnderlineTabs,
  type ExtraFamilySection,
  type FamilySectionId,
} from '@/components/family/FamilyPickers';
import { FAMILY_GREEN_FILL, getFamilyGreenInk } from '@/components/family/familyTheme';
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
  sanitizeExternalUrl,
} from '@/utils/formatters';

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  this_month: 'Este mês',
  last_month: 'Mês anterior',
  last_3_months: 'Últimos 3 meses',
  all: 'Todo período',
};

const EXTRA_SECTION_TITLES: Record<ExtraFamilySection, string> = {
  fixed: 'Fixos',
  goals: 'Metas & Investimentos',
  categories: 'Categorias',
  installments: 'Parcelamentos',
};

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

  // Onboarding & Invite states
  const [onboardingMode, setOnboardingMode] = useState<'create' | 'join'>('create');
  const [familyNameDraft, setFamilyNameDraft] = useState('Nossa Família');
  const [memberNameDraft, setMemberNameDraft] = useState(snapshot.preferences.userName || 'Você');
  const [inviteInput, setInviteInput] = useState('');
  const [invitePreview, setInvitePreview] = useState<FamilyInvitePreview | null>(null);
  const [loadingInvitePreview, setLoadingInvitePreview] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  // Navigation & filter states
  const [activeSection, setActiveSection] = useState<FamilySectionId>('overview');
  const [selectedMemberUid, setSelectedMemberUid] = useState<string | 'all'>('all');
  const [historyFilter, setHistoryFilter] = useState<FamilyHistoryFilter>('all');
  const [historyCategoryId, setHistoryCategoryId] = useState<CategoryId | null>(null);

  // Clean modal sheets (keeps invite, pickers & modules separated from main canvas)
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [memberPickerOpen, setMemberPickerOpen] = useState(false);
  const [moreModalOpen, setMoreModalOpen] = useState(false);
  const [periodModalOpen, setPeriodModalOpen] = useState(false);

  // Transaction modals
  const [editingOwnTx, setEditingOwnTx] = useState<Transaction | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [viewingPartnerTx, setViewingPartnerTx] = useState<FamilyTransaction | null>(null);
  const [chatTopOffset, setChatTopOffset] = useState(0);
  const [compactWebChat, setCompactWebChat] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const syncCompact = () => {
      const vh = window.visualViewport?.height ?? window.innerHeight;
      setCompactWebChat(vh > 0 && vh < 520);
    };
    syncCompact();
    const vv = window.visualViewport;
    window.addEventListener('resize', syncCompact);
    vv?.addEventListener('resize', syncCompact);
    return () => {
      window.removeEventListener('resize', syncCompact);
      vv?.removeEventListener('resize', syncCompact);
    };
  }, []);

  useEffect(() => {
    setMemberNameDraft((prev) =>
      prev === 'Você' && snapshot.preferences.userName ? snapshot.preferences.userName : prev,
    );
  }, [snapshot.preferences.userName]);

  useEffect(() => {
    if (!noticeText) return;
    const t = setTimeout(() => setNoticeText(null), 2600);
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
          setActionError('Convite inválido ou expirado.');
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
      familyMetrics.memberSummaries.find((m) => m.uid === selectedMemberUid)?.name ?? 'Membro'
    );
  }, [selectedMemberUid, familyMetrics.memberSummaries]);

  const selectedMemberColor =
    selectedMemberUid === 'all'
      ? palette.brandGreen
      : memberColorMap.get(selectedMemberUid) ?? palette.brandGreen;

  const webInviteUrl = family ? buildWebInviteUrl(family.inviteCode) : '';
  const appInviteUrl = family ? buildAppInviteUrl(family.inviteCode) : '';

  const handleCopyInvite = async () => {
    if (!family) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(webInviteUrl);
        return;
      } catch {
        // Fallback to Share API
      }
    }
    await Share.share({
      title: `Convite • ${family.familyName}`,
      message: `Entre na família "${family.familyName}" no Obscure Day:\n${webInviteUrl}\n\nApp: ${appInviteUrl}\nCódigo: ${family.inviteCode}`,
      url: webInviteUrl,
    });
  };

  const handleShareInvite = async () => {
    if (!family) return;
    await Share.share({
      title: `Convite • ${family.familyName}`,
      message: `Vem gerenciar os gastos e ganhos juntos no Obscure Day (${family.familyName}):\n${webInviteUrl}\n\nCódigo: ${family.inviteCode}`,
      url: webInviteUrl,
    });
  };

  const handleCreateFamily = async () => {
    setActionError(null);
    const cleanFam = familyNameDraft.trim();
    const cleanName = memberNameDraft.trim();
    if (!cleanFam) {
      setActionError('Informe o nome da família.');
      return;
    }
    if (!cleanName) {
      setActionError('Informe seu nome.');
      return;
    }
    setSubmittingAction(true);
    try {
      await createFamily(cleanFam, cleanName);
      setNoticeText('Família criada! Use Convidar no topo para chamar alguém.');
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
      setActionError('Link ou código de convite inválido.');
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
      setNoticeText('Você entrou na família.');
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
      setNoticeText('Novo código de convite gerado.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao gerar novo convite.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleLeaveFamily = () => {
    const runLeave = () => {
      setActionError(null);
      setInvitePreview(null);
      setPendingInviteCode(null);
      void leaveFamily().then(() => {
        setActiveSection('overview');
        setNoticeText('Você saiu da família. Seus dados locais foram mantidos.');
      });
    };
    if (Platform.OS === 'web') {
      runLeave();
      return;
    }
    Alert.alert(
      'Sair da família',
      'Seu histórico pessoal local continuará salvo normalmente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair', style: 'destructive', onPress: runLeave },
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

  const syncDotColor =
    familySyncStatus === 'live'
      ? FAMILY_GREEN_FILL
      : familySyncStatus === 'error'
        ? palette.brandCoral
        : palette.textMuted;
  const greenInk = getFamilyGreenInk(palette);

  const isExtraSection =
    activeSection === 'fixed' ||
    activeSection === 'goals' ||
    activeSection === 'categories' ||
    activeSection === 'installments';

  const renderFamilyTopShell = () => {
    if (!family) return null;
    const hideContextForWebKeyboard =
      Platform.OS === 'web' && activeSection === 'chat' && compactWebChat;
    return (
      <View
        style={[
          styles.topShell,
          { backgroundColor: palette.bgSurface, borderBottomColor: palette.borderSubtle },
        ]}>
        {/* Context Row: Member Picker + Period Picker */}
        {!hideContextForWebKeyboard ? (
          <View style={styles.contextRow}>
            <PressableScale
              onPress={() => setMemberPickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Alternar membro: ${activeScopeName}`}
              containerStyle={styles.memberPillOuter}
              style={[
                styles.contextPill,
                styles.memberPillInner,
                { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
              ]}>
              <View style={[styles.statusDot, { backgroundColor: syncDotColor }]} />
              {selectedMemberUid === 'all' ? (
                <Users size={14} color={greenInk} strokeWidth={2.2} />
              ) : (
                <View style={[styles.memberDotSmall, { backgroundColor: selectedMemberColor }]} />
              )}
              <Text style={[styles.memberPillText, { color: palette.textPrimary }]} numberOfLines={1}>
                {activeScopeName}
              </Text>
              <ChevronDown size={14} color={palette.textSecondary} />
            </PressableScale>

            {activeSection === 'overview' || activeSection === 'analytics' ? (
              <PressableScale
                onPress={() => setPeriodModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Filtrar período: ${PERIOD_LABELS[period]}`}
                containerStyle={styles.rightPillOuter}
                style={[
                  styles.contextPill,
                  { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
                ]}>
                <Calendar size={14} color={palette.textSecondary} strokeWidth={2} />
                <Text style={[styles.contextPillText, { color: palette.textPrimary }]} numberOfLines={1}>
                  {PERIOD_LABELS[period]}
                </Text>
                <ChevronDown size={14} color={palette.textSecondary} />
              </PressableScale>
            ) : isExtraSection ? (
              <PressableScale
                onPress={() => setMoreModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Alternar módulo da família"
                containerStyle={styles.rightPillOuter}
                style={[
                  styles.contextPill,
                  { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
                ]}>
                <Text style={[styles.contextPillText, { color: palette.textSecondary }]} numberOfLines={1}>
                  Módulos
                </Text>
                <ChevronDown size={14} color={palette.textSecondary} />
              </PressableScale>
            ) : null}
          </View>
        ) : null}

        {/* Sub-page header when inside Fixos/Metas/Categorias/Parcelamentos, otherwise clean 5-slot underline bar */}
        {isExtraSection ? (
          <View style={styles.subSectionBar}>
            <PressableScale
              onPress={() => setActiveSection('overview')}
              style={styles.backTrigger}
              accessibilityRole="button"
              accessibilityLabel="Voltar para Resumo da família">
              <ArrowLeft size={18} color={palette.textPrimary} strokeWidth={2.2} />
              <Text style={[styles.subSectionTitle, { color: palette.textPrimary }]}>
                {EXTRA_SECTION_TITLES[activeSection as ExtraFamilySection]}
              </Text>
            </PressableScale>
          </View>
        ) : (
          <FamilyUnderlineTabs
            activeSection={activeSection}
            onSelectPrimary={(tab) => setActiveSection(tab)}
            onOpenMore={() => setMoreModalOpen(true)}
          />
        )}
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <View
        style={styles.topHeaderArea}
        onLayout={(event) => {
          const h = Math.round(event.nativeEvent.layout.height);
          setChatTopOffset((prev) => (prev === h ? prev : h));
        }}>
        <AppHeader
          title="Família"
          rightSlot={
            family ? (
              <View style={styles.headerRightGroup}>
                <PressableScale
                  onPress={() => setInviteModalOpen(true)}
                  accessibilityLabel="Convite e membros da família"
                  style={[
                    styles.headerIconBtn,
                    { backgroundColor: palette.bgCanvas, borderColor: palette.borderSubtle },
                  ]}>
                  <UserPlus size={19} color={palette.textPrimary} strokeWidth={2} />
                </PressableScale>
                <PressableScale
                  onPress={() => openNewTx('expense')}
                  accessibilityLabel="Adicionar lançamento"
                  style={[styles.headerPlusBtn, { backgroundColor: FAMILY_GREEN_FILL }]}>
                  <Plus size={20} color="#FFFFFF" strokeWidth={2.3} />
                </PressableScale>
              </View>
            ) : undefined
          }
        />

        {family ? renderFamilyTopShell() : null}
      </View>

      {family && activeSection === 'chat' ? (
        <View style={styles.chatBodyWrap}>
          {noticeText ? (
            <View pointerEvents="none" style={styles.chatNoticeWrap}>
              <View
                style={[
                  styles.banner,
                  { backgroundColor: palette.brandGreenSoft, borderColor: palette.brandGreen },
                ]}>
                <Check size={15} color={greenInk} />
                <Text style={[styles.bannerText, { color: greenInk }]}>
                  {noticeText}
                </Text>
              </View>
            </View>
          ) : null}
          <FamilyChatView
            scopeMemberUid={selectedMemberUid}
            activeScopeName={activeScopeName}
            familyMetrics={familyMetrics}
            iosKeyboardVerticalOffset={chatTopOffset}
          />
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
                <Check size={16} color={greenInk} />
                <Text style={[styles.bannerText, { color: greenInk }]}>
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

            {/* Incoming Invite Link Card */}
            {pendingInviteCode ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.bgSurface, borderColor: palette.brandGreen },
                ]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                    Convite recebido
                  </Text>
                  <PressableScale
                    onPress={() => {
                      setPendingInviteCode(null);
                      setInvitePreview(null);
                    }}
                    accessibilityLabel="Fechar convite"
                    style={styles.closeIconBtn}>
                    <X size={18} color={palette.textSecondary} />
                  </PressableScale>
                </View>

                {loadingInvitePreview ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color={FAMILY_GREEN_FILL} />
                    <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                      Verificando convite...
                    </Text>
                  </View>
                ) : invitePreview ? (
                  <>
                    <View
                      style={[
                        styles.inviteSummaryBlock,
                        { borderBottomColor: palette.borderSubtle },
                      ]}>
                      <Text style={[styles.inviteFamName, { color: palette.textPrimary }]}>
                        {invitePreview.familyName}
                      </Text>
                      <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                        Convite de {invitePreview.inviterName}
                      </Text>
                    </View>

                    <View style={styles.field}>
                      <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                        Seu nome
                      </Text>
                      <TextInput
                        value={memberNameDraft}
                        onChangeText={setMemberNameDraft}
                        placeholder="Ex: Maria, João..."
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
                        { backgroundColor: FAMILY_GREEN_FILL, opacity: submittingAction ? 0.65 : 1 },
                      ]}>
                      {submittingAction ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.primaryBtnText}>Entrar na família</Text>
                      )}
                    </PressableScale>
                  </>
                ) : (
                  <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                    Convite inválido ou expirado.
                  </Text>
                )}
              </View>
            ) : null}

            {!family ? (
              <>
                <View style={[styles.modeUnderlineBar, { borderBottomColor: palette.borderSubtle }]}>
                  {(
                    [
                      { id: 'create', label: 'Criar família' },
                      { id: 'join', label: 'Tenho convite' },
                    ] as const
                  ).map((m) => {
                    const active = onboardingMode === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => {
                          setActionError(null);
                          setOnboardingMode(m.id);
                        }}
                        style={[
                          styles.modeUnderlineSlot,
                          active && {
                            borderBottomColor: FAMILY_GREEN_FILL,
                            borderBottomWidth: 2.5,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.modeSwitchText,
                            {
                              color: active ? palette.textPrimary : palette.textSecondary,
                              fontFamily: active ? FontFamily.bold : FontFamily.semiBold,
                            },
                          ]}>
                          {m.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.card,
                    { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                  ]}>
                  {onboardingMode === 'create' ? (
                    <>
                      <View style={styles.field}>
                        <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                          Nome da família
                        </Text>
                        <TextInput
                          value={familyNameDraft}
                          onChangeText={setFamilyNameDraft}
                          placeholder="Ex: Nossa Casa"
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
                          Seu nome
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
                          { backgroundColor: FAMILY_GREEN_FILL, opacity: submittingAction ? 0.65 : 1 },
                        ]}>
                        {submittingAction ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryBtnText}>Criar família</Text>
                        )}
                      </PressableScale>

                      <Text style={[styles.footnote, { color: palette.textMuted }]}>
                        Seus dados locais fora desta aba continuam individuais.
                      </Text>
                    </>
                  ) : (
                    <>
                      <View style={styles.field}>
                        <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                          Link ou código do convite
                        </Text>
                        <TextInput
                          value={inviteInput}
                          onChangeText={setInviteInput}
                          placeholder="Cole o link ou código..."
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
                      </View>

                      <PressableScale
                        onPress={handleLookupManualInvite}
                        style={[styles.primaryBtn, { backgroundColor: FAMILY_GREEN_FILL }]}>
                        <Link2 size={16} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>Continuar</Text>
                      </PressableScale>
                    </>
                  )}
                </View>
              </>
            ) : (
              <>
                {activeSection === 'overview' ? (
                  <FamilyOverviewView
                    familyMetrics={familyMetrics}
                    selectedMemberUid={selectedMemberUid}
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
                    currentUid={currentUid}
                    memberColorMap={memberColorMap}
                  />
                ) : null}

                {activeSection === 'categories' ? (
                  <FamilyCategoriesView
                    transactions={allScopedTxsSorted}
                    selectedMemberUid={selectedMemberUid}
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

      {/* Separated Modals & Pickers */}
      {family ? (
        <>
          <FamilyInviteModal
            visible={inviteModalOpen}
            onClose={() => setInviteModalOpen(false)}
            family={family}
            webInviteUrl={webInviteUrl}
            members={familyMetrics.memberSummaries}
            currentUid={currentUid}
            submitting={submittingAction}
            onCopyInvite={handleCopyInvite}
            onShareInvite={handleShareInvite}
            onRegenerateInvite={handleRegenerateInvite}
            onLeaveFamily={handleLeaveFamily}
          />

          <FamilyMemberPickerModal
            visible={memberPickerOpen}
            onClose={() => setMemberPickerOpen(false)}
            selectedMemberUid={selectedMemberUid}
            members={familyMetrics.memberSummaries}
            currentUid={currentUid}
            combinedBalance={familyMetrics.combinedMetrics.balance}
            onSelect={setSelectedMemberUid}
          />

          <FamilyMoreModal
            visible={moreModalOpen}
            onClose={() => setMoreModalOpen(false)}
            onSelectSection={(section) => setActiveSection(section)}
            onOpenInvite={() => setInviteModalOpen(true)}
            onSyncNow={() => void syncFamilyNow()}
          />

          <Modal
            visible={periodModalOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setPeriodModalOpen(false)}>
            <View style={[styles.periodModalBackdrop, { backgroundColor: palette.overlayBackdrop }]}>
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={() => setPeriodModalOpen(false)}
              />
              <View
                style={[
                  styles.periodSheet,
                  { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                ]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>Período</Text>
                  <PressableScale
                    onPress={() => setPeriodModalOpen(false)}
                    style={styles.closeIconBtn}>
                    <X size={20} color={palette.textSecondary} />
                  </PressableScale>
                </View>

                {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map((key) => {
                  const selected = key === period;
                  return (
                    <PressableScale
                      key={key}
                      onPress={() => {
                        setPeriod(key);
                        setPeriodModalOpen(false);
                      }}
                      style={[
                        styles.periodOptionRow,
                        selected && { backgroundColor: palette.brandGreenSoft },
                      ]}>
                      <Text
                        style={[
                          styles.periodOptionLabel,
                          {
                            color: selected ? greenInk : palette.textPrimary,
                            fontFamily: selected ? FontFamily.bold : FontFamily.medium,
                          },
                        ]}>
                        {PERIOD_LABELS[key]}
                      </Text>
                      {selected ? (
                        <Check size={17} color={greenInk} strokeWidth={2.4} />
                      ) : null}
                    </PressableScale>
                  );
                })}
              </View>
            </View>
          </Modal>
        </>
      ) : null}

      {/* Edit/Create own transaction */}
      <TransactionEditModal
        visible={editModalVisible}
        transaction={editingOwnTx}
        defaultType={modalDefaultType}
        onClose={() => {
          setEditModalVisible(false);
          setEditingOwnTx(null);
        }}
      />

      {/* Read-only partner transaction sheet */}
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
                  {viewingPartnerTx.ownerName}
                </Text>
                <PressableScale
                  onPress={() => setViewingPartnerTx(null)}
                  style={styles.closeIconBtn}>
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
                        ? greenInk
                        : palette.brandCoralText,
                  },
                ]}>
                {formatSignedBRL(viewingPartnerTx.amount, viewingPartnerTx.type)}
              </Text>

              <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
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
                  style={[styles.primaryBtn, { backgroundColor: FAMILY_GREEN_FILL }]}>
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
  screen: { flex: 1, minHeight: 0 },
  topHeaderArea: { flexShrink: 0 },
  headerRightGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPlusBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topShell: {
    borderBottomWidth: 1,
  },
  contextRow: {
    maxWidth: 552,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  memberPillOuter: {
    flexShrink: 1,
    minWidth: 0,
  },
  rightPillOuter: {
    flexShrink: 0,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  memberPillInner: {
    maxWidth: '100%',
  },
  statusDot: { width: 7, height: 7, borderRadius: Radii.pill, flexShrink: 0 },
  memberDotSmall: { width: 8, height: 8, borderRadius: Radii.pill, flexShrink: 0 },
  contextPillText: { fontFamily: FontFamily.semiBold, fontSize: 13 },
  memberPillText: { fontFamily: FontFamily.semiBold, fontSize: 13, flexShrink: 1, minWidth: 0 },
  subSectionBar: {
    maxWidth: 552,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  backTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
  },
  subSectionTitle: { fontFamily: FontFamily.bold, fontSize: 16 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    alignItems: 'center',
  },
  chatBodyWrap: { flex: 1, minHeight: 0 },
  chatNoticeWrap: {
    position: 'absolute',
    top: 10,
    left: 16,
    right: 16,
    zIndex: 20,
  },
  maxCol: { width: '100%', maxWidth: 520, gap: 14 },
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
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 18, gap: 14 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: { fontFamily: FontFamily.extraBold, fontSize: 17, letterSpacing: -0.2 },
  closeIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  subCopy: { fontFamily: FontFamily.medium, fontSize: 13 },
  modeUnderlineBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    gap: 8,
  },
  modeUnderlineSlot: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  modeSwitchText: { fontSize: 14 },
  field: { gap: 6 },
  inputLabel: { fontFamily: FontFamily.semiBold, fontSize: 12 },
  input: {
    height: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 16,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#FFFFFF' },
  footnote: { fontFamily: FontFamily.medium, fontSize: 12, textAlign: 'center' },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  inviteSummaryBlock: { borderBottomWidth: 1, paddingBottom: 10, gap: 4 },
  inviteFamName: { fontFamily: FontFamily.extraBold, fontSize: 16 },
  periodModalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  periodSheet: {
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 4,
  },
  periodOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
  },
  periodOptionLabel: { fontSize: 14 },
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
