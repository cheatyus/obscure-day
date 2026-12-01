import {
  Calendar,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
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
import { DonutChart } from '@/components/DonutChart';
import { PressableScale } from '@/components/PressableScale';
import { TransactionEditModal } from '@/components/TransactionEditModal';
import { TransactionRow } from '@/components/TransactionRow';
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
} from '@/types/finance';
import {
  formatBRL,
  formatPercent,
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

type ScopeTypeFilter = 'all' | 'income' | 'expense';

export default function FamiliaScreen() {
  const {
    palette,
    snapshot,
    period,
    setPeriod,
    currentUid,
    familyMembers,
    familyTransactions,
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

  // Dashboard states
  const [selectedMemberUid, setSelectedMemberUid] = useState<string | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<ScopeTypeFilter>('all');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [inviteBoxExpanded, setInviteBoxExpanded] = useState(true);

  // Modals
  const [editingOwnTx, setEditingOwnTx] = useState<Transaction | null>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [viewingPartnerTx, setViewingPartnerTx] = useState<FamilyTransaction | null>(null);

  useEffect(() => {
    setMemberNameDraft((prev) =>
      prev === 'Você' && snapshot.preferences.userName ? snapshot.preferences.userName : prev,
    );
  }, [snapshot.preferences.userName]);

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
      computeFamilyMetrics(familyMembers, familyTransactions, period, selectedMemberUid),
    [familyMembers, familyTransactions, period, selectedMemberUid],
  );

  const memberColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of familyMetrics.memberSummaries) {
      map.set(m.uid, m.accentColor);
    }
    return map;
  }, [familyMetrics.memberSummaries]);

  const scopedTxs = useMemo(() => {
    return familyMetrics.scopedMetrics.filteredAll.filter((tx) => {
      if (typeFilter === 'income' && tx.type !== 'income') return false;
      if (typeFilter === 'expense' && tx.type !== 'expense') return false;
      if (selectedCategoryId && tx.categoryId !== selectedCategoryId) return false;
      return true;
    });
  }, [familyMetrics.scopedMetrics.filteredAll, typeFilter, selectedCategoryId]);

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
        setEditModalVisible(true);
        return;
      }
    }
    setViewingPartnerTx(tx);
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

  return (
    <View style={[styles.screen, { backgroundColor: palette.bgCanvas }]}>
      <AppHeader
        title="Família"
        rightSlot={
          family ? (
            <PressableScale
              onPress={() => {
                setEditingOwnTx(null);
                setEditModalVisible(true);
              }}
              accessibilityLabel="Adicionar lançamento na família"
              style={[styles.headerPlusBtn, { backgroundColor: palette.brandGreen }]}>
              <Plus size={20} color="#FFFFFF" strokeWidth={2.3} />
            </PressableScale>
          ) : undefined
        }
      />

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

          {/* Pending Invite Acceptance Card (works both before joining or switching invite) */}
          {pendingInviteCode ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.brandGreen,
                },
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
                    style={[
                      styles.isolationNote,
                      { backgroundColor: palette.brandGreenSoft },
                    ]}>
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
                  Crie um espaço conjunto com sua namorada ou família. Fora desta aba, seus gastos locais continuam 100% individuais — aqui vocês enxergam tudo somado e separado por pessoa, atualizado em tempo real.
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
              {/* Active Family Header & Invite Card */}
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
                      <Text style={[styles.syncLabel, { color: syncColor }]}>
                        {syncLabel}
                      </Text>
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
                        { backgroundColor: palette.bgSubtle, borderColor: palette.borderSubtle },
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
                    <Text
                      selectable
                      numberOfLines={2}
                      style={[styles.inviteUrlText, { color: palette.textPrimary }]}>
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
                        style={[
                          styles.inviteActionBtn,
                          { backgroundColor: palette.bgSubtle },
                        ]}>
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

              {/* Period & Member Filter */}
              <View style={styles.controlsBlock}>
                <View style={styles.periodWrap}>
                  <PressableScale
                    onPress={() => setPeriodMenuOpen((o) => !o)}
                    style={[
                      styles.periodPill,
                      {
                        backgroundColor: palette.bgSurface,
                        borderColor: palette.borderSubtle,
                      },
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
                        {
                          backgroundColor: palette.bgSurface,
                          borderColor: palette.borderSubtle,
                        },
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
                          selectedMemberUid === 'all'
                            ? palette.brandGreen
                            : palette.borderSubtle,
                      },
                    ]}>
                    <Users
                      size={14}
                      color={selectedMemberUid === 'all' ? '#FFFFFF' : palette.textSecondary}
                    />
                    <Text
                      style={[
                        styles.memberChipText,
                        {
                          color:
                            selectedMemberUid === 'all' ? '#FFFFFF' : palette.textPrimary,
                        },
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
              </View>

              {/* Combined / Scoped KPI Card */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                ]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                    {selectedMemberUid === 'all'
                      ? 'RESUMO CONJUNTO DA FAMÍLIA'
                      : `VISÃO INDIVIDUAL • ${activeScopeName.toUpperCase()}`}
                  </Text>
                  {selectedMemberUid !== 'all' ? (
                    <PressableScale onPress={() => setSelectedMemberUid('all')}>
                      <Text style={[styles.linkAction, { color: palette.brandGreenText }]}>
                        Ver juntos
                      </Text>
                    </PressableScale>
                  ) : null}
                </View>

                <View style={styles.kpiRow}>
                  <View style={styles.kpiCol}>
                    <Text style={[styles.kpiMiniLabel, { color: palette.textSecondary }]}>
                      Receitas
                    </Text>
                    <Text style={[styles.kpiMiniVal, { color: palette.brandGreenText }]}>
                      {formatBRL(familyMetrics.scopedMetrics.incomeTotal)}
                    </Text>
                  </View>
                  <View style={styles.kpiCol}>
                    <Text style={[styles.kpiMiniLabel, { color: palette.textSecondary }]}>
                      Gastos
                    </Text>
                    <Text style={[styles.kpiMiniVal, { color: palette.brandCoralText }]}>
                      {formatBRL(familyMetrics.scopedMetrics.expenseTotal)}
                    </Text>
                  </View>
                </View>

                <View style={[styles.balanceStrip, { backgroundColor: palette.bgCanvas }]}>
                  <Text style={[styles.balanceStripLabel, { color: palette.textSecondary }]}>
                    Saldo ({activeScopeName})
                  </Text>
                  <Text
                    style={[
                      styles.balanceStripVal,
                      {
                        color:
                          familyMetrics.scopedMetrics.balance >= 0
                            ? palette.brandGreenText
                            : palette.brandCoralText,
                      },
                    ]}>
                    {formatBRL(familyMetrics.scopedMetrics.balance)}
                  </Text>
                </View>

                {familyMetrics.totalGoalsCount > 0 ||
                familyMetrics.totalRecurringExpense > 0 ||
                familyMetrics.totalRecurringIncome > 0 ? (
                  <View style={styles.extraMetaRow}>
                    {familyMetrics.totalGoalsCount > 0 ? (
                      <Text style={[styles.extraMetaText, { color: palette.textSecondary }]}>
                        Metas ({familyMetrics.totalGoalsCount}):{' '}
                        {formatBRL(familyMetrics.totalGoalsSaved)} /{' '}
                        {formatBRL(familyMetrics.totalGoalsTarget)}
                      </Text>
                    ) : null}
                    {familyMetrics.totalRecurringExpense > 0 ? (
                      <Text style={[styles.extraMetaText, { color: palette.textSecondary }]}>
                        Fixos ativos: {formatBRL(familyMetrics.totalRecurringExpense)}/mês
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* Separated Per-Member Breakdown Card */}
              {familyMetrics.memberSummaries.length > 0 ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                  ]}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                      CADA PESSOA SEPARADO
                    </Text>
                    <Text style={[styles.tapHint, { color: palette.textMuted }]}>
                      Toque para filtrar
                    </Text>
                  </View>

                  <View style={styles.membersList}>
                    {familyMetrics.memberSummaries.map((m, idx) => {
                      const isSelf = currentUid === m.uid;
                      const isSelected = selectedMemberUid === m.uid;
                      return (
                        <PressableScale
                          key={m.uid}
                          onPress={() =>
                            setSelectedMemberUid((cur) => (cur === m.uid ? 'all' : m.uid))
                          }
                          style={[
                            styles.memberRow,
                            idx < familyMetrics.memberSummaries.length - 1 && {
                              borderBottomWidth: 1,
                              borderBottomColor: palette.borderSubtle,
                            },
                            isSelected && { backgroundColor: palette.brandGreenSoft },
                          ]}>
                          <View style={styles.memberRowTop}>
                            <View style={styles.memberIdentity}>
                              <View
                                style={[
                                  styles.memberAvatarDot,
                                  { backgroundColor: m.accentColor },
                                ]}
                              />
                              <Text style={[styles.memberName, { color: palette.textPrimary }]}>
                                {m.name}
                                {isSelf ? ' (você)' : ''}
                              </Text>
                            </View>
                            <Text
                              style={[
                                styles.memberBalance,
                                {
                                  color:
                                    m.balance >= 0
                                      ? palette.brandGreenText
                                      : palette.brandCoralText,
                                },
                              ]}>
                              Saldo {formatBRL(m.balance)}
                            </Text>
                          </View>

                          <View style={styles.memberNumbersRow}>
                            <Text style={[styles.memberNumItem, { color: palette.brandGreenText }]}>
                              +{formatBRL(m.incomeTotal)}
                            </Text>
                            <Text style={[styles.memberNumItem, { color: palette.brandCoralText }]}>
                              -{formatBRL(m.expenseTotal)}
                            </Text>
                            <Text style={[styles.memberNumItem, { color: palette.textMuted }]}>
                              {m.expenseSharePct}% dos gastos •{' '}
                              {pluralizePt(m.txCount, 'item', 'itens')}
                            </Text>
                          </View>
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Category Breakdown for current scope */}
              {familyMetrics.scopedMetrics.categoryBreakdown.length > 0 ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                  ]}>
                  <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                    GASTOS POR CATEGORIA ({activeScopeName.toUpperCase()})
                  </Text>
                  <View style={styles.donutWrap}>
                    <DonutChart
                      items={familyMetrics.scopedMetrics.categoryBreakdown}
                      total={familyMetrics.scopedMetrics.expenseTotal}
                      selectedCategoryId={selectedCategoryId}
                      onSelectCategory={(id) =>
                        setSelectedCategoryId((cur) => (cur === id ? null : id))
                      }
                    />
                  </View>
                  <View style={styles.catLegend}>
                    {familyMetrics.scopedMetrics.categoryBreakdown.slice(0, 5).map((item) => (
                      <View key={item.categoryId} style={styles.catLegendRow}>
                        <View style={styles.catLeft}>
                          <View
                            style={[styles.memberChipDot, { backgroundColor: item.color }]}
                          />
                          <Text style={[styles.catName, { color: palette.textPrimary }]}>
                            {item.label}
                          </Text>
                        </View>
                        <Text style={[styles.catVal, { color: palette.textPrimary }]}>
                          {formatBRL(item.amount)} ({formatPercent(item.percentage)})
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Combined or Individual Transactions List */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
                ]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                    LANÇAMENTOS ({activeScopeName.toUpperCase()})
                  </Text>
                  <Text style={[styles.tapHint, { color: palette.textMuted }]}>
                    {pluralizePt(scopedTxs.length, 'registro', 'registros')}
                  </Text>
                </View>

                <View style={styles.typeFilterRow}>
                  {(
                    [
                      { id: 'all', label: 'Tudo' },
                      { id: 'expense', label: 'Saídas' },
                      { id: 'income', label: 'Entradas' },
                    ] as const
                  ).map((opt) => {
                    const active = typeFilter === opt.id;
                    return (
                      <PressableScale
                        key={opt.id}
                        onPress={() => setTypeFilter(opt.id)}
                        style={[
                          styles.typePill,
                          {
                            backgroundColor: active ? palette.brandGreen : palette.bgSubtle,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.typePillText,
                            { color: active ? '#FFFFFF' : palette.textPrimary },
                          ]}>
                          {opt.label}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>

                {scopedTxs.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={[styles.subCopy, { color: palette.textSecondary }]}>
                      Nenhum lançamento neste filtro ainda. Adicione pelo Chat IA, botão + acima ou convide sua família!
                    </Text>
                  </View>
                ) : (
                  <View>
                    {scopedTxs.map((tx, idx) => (
                      <TransactionRow
                        key={`${tx.ownerUid}_${tx.originalTxId}`}
                        transaction={tx}
                        showDivider={idx < scopedTxs.length - 1}
                        onPress={() => handleTxPress(tx)}
                        ownerBadge={{
                          name:
                            currentUid === tx.ownerUid
                              ? `${tx.ownerName} (você)`
                              : tx.ownerName,
                          color: memberColorMap.get(tx.ownerUid) ?? '#38BDF8',
                        }}
                      />
                    ))}
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Edit/Create own transaction (automatically syncs local + family) */}
      <TransactionEditModal
        visible={editModalVisible}
        transaction={editingOwnTx}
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
  maxCol: {
    width: '100%',
    maxWidth: 520,
    gap: 14,
  },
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
  bannerText: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  sectionLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  subCopy: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  field: {
    gap: 6,
  },
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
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
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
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
  secondaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  inviteSummaryBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  inviteFamName: {
    fontFamily: FontFamily.extraBold,
    fontSize: 16,
  },
  isolationNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: Radii.md,
    padding: 10,
  },
  isolationText: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    lineHeight: 17,
  },
  famHeaderLeft: {
    flex: 1,
    gap: 4,
  },
  syncMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: Radii.pill,
  },
  syncLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallIconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteDrawer: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  inviteUrlText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
  },
  codeText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  inviteBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  inviteActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inviteActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  inviteActionAltText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  inviteFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  textAction: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  leaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  controlsBlock: {
    gap: 10,
    zIndex: 20,
  },
  periodWrap: {
    alignSelf: 'flex-start',
    position: 'relative',
    zIndex: 25,
  },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  periodText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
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
  periodOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.sm,
  },
  periodOptionText: {
    fontSize: 13,
  },
  memberChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  memberChipDot: {
    width: 8,
    height: 8,
    borderRadius: Radii.pill,
  },
  memberChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  linkAction: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCol: {
    flex: 1,
    gap: 4,
  },
  kpiMiniLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  kpiMiniVal: {
    fontFamily: FontFamily.extraBold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  balanceStrip: {
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceStripLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  balanceStripVal: {
    fontFamily: FontFamily.extraBold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  extraMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  extraMetaText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  tapHint: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  membersList: {
    gap: 2,
  },
  memberRow: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radii.sm,
    gap: 5,
  },
  memberRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  memberIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  memberAvatarDot: {
    width: 10,
    height: 10,
    borderRadius: Radii.pill,
  },
  memberName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  memberBalance: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  memberNumbersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingLeft: 18,
  },
  memberNumItem: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  donutWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  catLegend: {
    gap: 6,
  },
  catLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  catName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  catVal: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  typeFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  typePillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  emptyBox: {
    paddingVertical: 14,
  },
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
  partnerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
  },
  partnerAmount: {
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
});
