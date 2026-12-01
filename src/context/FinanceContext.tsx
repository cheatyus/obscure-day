import { router } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, useColorScheme } from 'react-native';
import { Palettes, type ThemePalette } from '@/constants/theme';
import { getCategoryMeta } from '@/data/categories';
import { parseChatInput } from '@/services/chatParser';
import {
  buildFamilyChatReply,
  type FamilyDashboardMetrics,
} from '@/services/familyCalculations';
import { extractInviteCodeFromInput } from '@/services/familyInviteLink';
import {
  createFamilyInCloud,
  deleteSyncedGoalByLocalId,
  deleteSyncedRecurringByLocalId,
  deleteSyncedTransactionByLocalId,
  fetchInvitePreview,
  joinFamilyByInvite,
  leaveFamilyInCloud,
  regenerateFamilyInviteInCloud,
  subscribeToFamily,
  syncMemberAndTransactions,
  syncMemberSummaryOnly,
  upsertSyncedGoal,
  upsertSyncedRecurringItem,
  upsertSyncedTransaction,
} from '@/services/familySyncService';
import { ensureSignedInUid } from '@/services/firebaseClient';
import { computeDashboardMetrics } from '@/services/financeCalculations';
import {
  createEmptySnapshot,
  financeRepository,
} from '@/storage/financeRepository';
import type {
  AppStoreSnapshot,
  ChatMessage,
  FamilyGoal,
  FamilyInvitePreview,
  FamilyMember,
  FamilyRecurringItem,
  FamilyTransaction,
  GoalItem,
  ParsedTransactionDraft,
  PaymentMethodItem,
  PeriodFilter,
  RecurringItem,
  Transaction,
} from '@/types/finance';
import { formatBRL, formatSignedBRL, pluralizePt, sanitizeExternalUrl, toLocalDateISO } from '@/utils/formatters';

export type FamilySyncStatus = 'idle' | 'syncing' | 'live' | 'error';

interface FinanceContextValue {
  loaded: boolean;
  snapshot: AppStoreSnapshot;
  palette: ThemePalette;
  period: PeriodFilter;
  setPeriod: (p: PeriodFilter) => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDarkMode: () => void;
  setUserName: (name: string) => void;
  setMonthlyLimit: (limit: number) => void;
  sendChatMessage: (text: string, optionalUrl?: string) => { createdTx?: Transaction };
  addTransaction: (input: Omit<Transaction, 'id' | 'createdAt'>) => Transaction;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  attachLinkToTransaction: (id: string, rawUrl: string) => boolean;
  addRecurringItem: (item: Omit<RecurringItem, 'id'>) => void;
  toggleRecurringItem: (id: string) => void;
  deleteRecurringItem: (id: string) => void;
  applyRecurringNow: (id: string) => Transaction | null;
  addGoal: (goal: Omit<GoalItem, 'id'>) => void;
  contributeGoal: (id: string, delta: number) => void;
  deleteGoal: (id: string) => void;
  addPaymentMethod: (pm: Omit<PaymentMethodItem, 'id'>) => void;
  togglePaymentMethod: (id: string) => void;
  deletePaymentMethod: (id: string) => void;
  clearChatHistory: () => void;
  clearFamilyChatHistory: () => void;
  sendFamilyChatMessage: (params: {
    text: string;
    scopeMemberUid: string | 'all';
    activeScopeName: string;
    familyMetrics: FamilyDashboardMetrics;
    optionalUrl?: string;
  }) => { createdTx?: Transaction };
  clearAllData: () => Promise<void>;
  getTransactionById: (id?: string) => Transaction | undefined;
  currentUid: string | null;
  familyMembers: FamilyMember[];
  familyTransactions: FamilyTransaction[];
  familyGoals: FamilyGoal[];
  familyRecurringItems: FamilyRecurringItem[];
  familySyncStatus: FamilySyncStatus;
  familyError: string | null;
  pendingInviteCode: string | null;
  setPendingInviteCode: (code: string | null) => void;
  previewInvite: (rawInput: string) => Promise<FamilyInvitePreview | null>;
  createFamily: (familyName: string, memberName: string) => Promise<void>;
  joinFamily: (inviteCode: string, memberName: string) => Promise<void>;
  syncFamilyNow: () => Promise<void>;
  regenerateInviteLink: () => Promise<string>;
  leaveFamily: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildParsedTransaction(
  draft: ParsedTransactionDraft,
  amount: number,
  optionalUrl: string | undefined,
  now: Date,
): Transaction {
  return {
    id: makeId('tx'),
    type: draft.type,
    title: draft.title,
    merchant: draft.merchant,
    amount,
    categoryId: draft.categoryId,
    dateISO: draft.dateISO,
    createdAt: now.toISOString(),
    paymentMethod: draft.paymentMethod,
    installments: draft.installments,
    productUrl: sanitizeExternalUrl(draft.productUrl ?? optionalUrl),
    source: 'chat',
    rawMessage: draft.rawMessage,
  };
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [loaded, setLoaded] = useState(false);
  const [snapshot, setSnapshot] = useState<AppStoreSnapshot>(() => createEmptySnapshot());
  const snapshotRef = useRef<AppStoreSnapshot>(snapshot);
  const [period, setPeriod] = useState<PeriodFilter>('this_month');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [familyTransactions, setFamilyTransactions] = useState<FamilyTransaction[]>([]);
  const [familyGoals, setFamilyGoals] = useState<FamilyGoal[]>([]);
  const [familyRecurringItems, setFamilyRecurringItems] = useState<FamilyRecurringItem[]>([]);
  const [familySyncStatus, setFamilySyncStatus] = useState<FamilySyncStatus>('idle');
  const [familyError, setFamilyError] = useState<string | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);
  const handledInviteUrlRef = useRef<string | null>(null);
  const summarySyncMountedRef = useRef(false);
  const familyUnsubscribeRef = useRef<(() => void) | null>(null);
  const leavingFamilyRef = useRef(false);

  useEffect(() => {
    let active = true;
    financeRepository.loadSnapshot().then((data) => {
      if (!active) return;
      snapshotRef.current = data;
      setSnapshot(data);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((updater: (prev: AppStoreSnapshot) => AppStoreSnapshot) => {
    setSnapshot((prev) => {
      const next = updater(prev);
      snapshotRef.current = next;
      void financeRepository.saveSnapshot(next);
      return next;
    });
  }, []);

  // Capture invite deep links across Web (?invite=/path), Android APK, and iOS IPA
  const handleIncomingInviteUrl = useCallback((url?: string | null) => {
    if (!url || handledInviteUrlRef.current === url) return;
    const code = extractInviteCodeFromInput(url);
    if (!code) return;
    handledInviteUrlRef.current = url;
    setPendingInviteCode(code);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        const parsed = new URL(window.location.href);
        if (parsed.searchParams.has('invite')) {
          parsed.searchParams.delete('invite');
          const cleanSearch = parsed.searchParams.toString();
          const cleanUrl = `${parsed.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${parsed.hash}`;
          window.history.replaceState({}, '', cleanUrl);
        }
      } catch {
        // Ignore history rewrite failures
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      handleIncomingInviteUrl(window.location.href);
    } else {
      void Linking.getInitialURL().then((url) => {
        if (active) handleIncomingInviteUrl(url);
      });
    }
    const sub = Linking.addEventListener('url', (event) => {
      handleIncomingInviteUrl(event.url);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [handleIncomingInviteUrl]);

  useEffect(() => {
    if (loaded && pendingInviteCode) {
      router.replace('/(tabs)/familia' as never);
    }
  }, [loaded, pendingInviteCode]);

  // Keep Firebase session + real-time listeners alive while joined to a Family
  const activeFamilyId = snapshot.family?.familyId;
  useEffect(() => {
    if (!loaded || !activeFamilyId) {
      familyUnsubscribeRef.current?.();
      familyUnsubscribeRef.current = null;
      setFamilyMembers([]);
      setFamilyTransactions([]);
      setFamilyGoals([]);
      setFamilyRecurringItems([]);
      setFamilySyncStatus('idle');
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | null = null;
    leavingFamilyRef.current = false;
    setFamilySyncStatus('syncing');
    setFamilyError(null);

    const startRealtime = async () => {
      try {
        const uid = await ensureSignedInUid();
        if (!active || leavingFamilyRef.current) return;
        setCurrentUid(uid);

        const currentSnap = snapshotRef.current;
        if (currentSnap.family?.familyId === activeFamilyId) {
          await syncMemberAndTransactions(currentSnap.family, currentSnap);
        }
        if (!active || leavingFamilyRef.current) return;

        unsubscribe = subscribeToFamily(activeFamilyId, {
          onMembers: (members) => {
            if (!active || leavingFamilyRef.current) return;
            setFamilyMembers(members);
            setFamilySyncStatus('live');
            setFamilyError(null);
          },
          onTransactions: (txs) => {
            if (!active || leavingFamilyRef.current) return;
            setFamilyTransactions(txs);
            setFamilySyncStatus('live');
          },
          onGoals: (goals) => {
            if (!active || leavingFamilyRef.current) return;
            setFamilyGoals(goals);
            setFamilySyncStatus('live');
          },
          onRecurringItems: (items) => {
            if (!active || leavingFamilyRef.current) return;
            setFamilyRecurringItems(items);
            setFamilySyncStatus('live');
          },
          onError: (err) => {
            if (!active || leavingFamilyRef.current || !snapshotRef.current.family) return;
            setFamilySyncStatus('error');
            setFamilyError(err.message || 'Erro ao sincronizar com a família.');
          },
        });

        if (!active || leavingFamilyRef.current || snapshotRef.current.family?.familyId !== activeFamilyId) {
          unsubscribe();
          unsubscribe = null;
          return;
        }
        familyUnsubscribeRef.current = unsubscribe;
      } catch (err) {
        if (!active || leavingFamilyRef.current || !snapshotRef.current.family) return;
        setFamilySyncStatus('error');
        setFamilyError(err instanceof Error ? err.message : 'Falha na conexão com o Firebase.');
      }
    };

    void startRealtime();

    return () => {
      active = false;
      if (unsubscribe) {
        unsubscribe();
        if (familyUnsubscribeRef.current === unsubscribe) {
          familyUnsubscribeRef.current = null;
        }
      }
    };
  }, [loaded, activeFamilyId]);

  // Mirror profile, limits, goals, and recurring totals whenever changed while in a Family
  useEffect(() => {
    if (!loaded || !snapshot.family) {
      summarySyncMountedRef.current = false;
      return;
    }
    if (!summarySyncMountedRef.current) {
      summarySyncMountedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      const currentSnap = snapshotRef.current;
      if (!currentSnap.family) return;
      void syncMemberSummaryOnly(currentSnap.family, currentSnap).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [
    loaded,
    snapshot.family,
    snapshot.preferences.userName,
    snapshot.preferences.monthlyLimit,
    snapshot.goals,
    snapshot.recurringItems,
  ]);

  const palette = useMemo(() => {
    const isDark = snapshot.preferences.darkMode || (systemScheme === 'dark' && !snapshot.preferences.seeded);
    return Palettes[isDark ? 'dark' : 'light'];
  }, [snapshot.preferences.darkMode, snapshot.preferences.seeded, systemScheme]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const toggleDarkMode = useCallback(() => {
    persist((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        darkMode: !prev.preferences.darkMode,
      },
    }));
  }, [persist]);

  const setUserName = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      persist((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, userName: trimmed },
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        const updatedSnap: AppStoreSnapshot = {
          ...snapshotRef.current,
          preferences: { ...snapshotRef.current.preferences, userName: trimmed },
        };
        void syncMemberAndTransactions(fam, updatedSnap).catch(() => {});
      }
    },
    [persist],
  );

  const setMonthlyLimit = useCallback(
    (limit: number) => {
      if (!Number.isFinite(limit) || limit < 0) return;
      persist((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, monthlyLimit: limit },
      }));
    },
    [persist],
  );

  const addTransaction = useCallback(
    (input: Omit<Transaction, 'id' | 'createdAt'>): Transaction => {
      const created: Transaction = {
        ...input,
        id: makeId('tx'),
        createdAt: new Date().toISOString(),
        productUrl: sanitizeExternalUrl(input.productUrl),
      };
      persist((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        void upsertSyncedTransaction(
          fam.familyId,
          snapshotRef.current.preferences.userName,
          created,
        ).catch(() => {});
      }
      return created;
    },
    [persist],
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      const existing = snapshotRef.current.transactions.find((tx) => tx.id === id);
      const nextUrl =
        existing && patch.productUrl === undefined
          ? existing.productUrl
          : sanitizeExternalUrl(patch.productUrl);
      const optimisticUpdated = existing ? { ...existing, ...patch, productUrl: nextUrl } : null;

      persist((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) => {
          if (tx.id !== id) return tx;
          const resolvedUrl =
            patch.productUrl === undefined
              ? tx.productUrl
              : sanitizeExternalUrl(patch.productUrl);
          return { ...tx, ...patch, productUrl: resolvedUrl };
        }),
      }));

      const fam = snapshotRef.current.family;
      if (fam && optimisticUpdated) {
        void upsertSyncedTransaction(
          fam.familyId,
          snapshotRef.current.preferences.userName,
          optimisticUpdated,
        ).catch(() => {});
      }
    },
    [persist],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
        chatMessages: prev.chatMessages.map((m) =>
          m.transactionId === id ? { ...m, transactionId: undefined } : m,
        ),
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        void deleteSyncedTransactionByLocalId(fam.familyId, id).catch(() => {});
      }
    },
    [persist],
  );

  const attachLinkToTransaction = useCallback(
    (id: string, rawUrl: string): boolean => {
      const safe = sanitizeExternalUrl(rawUrl);
      if (!safe) return false;
      updateTransaction(id, { productUrl: safe });
      return true;
    },
    [updateTransaction],
  );

  const sendChatMessage = useCallback(
    (text: string, optionalUrl?: string): { createdTx?: Transaction } => {
      const safeOptionalUrl = sanitizeExternalUrl(optionalUrl);
      const combined = safeOptionalUrl && !text.includes(safeOptionalUrl)
        ? `${text.trim()} ${safeOptionalUrl}`.trim()
        : text.trim();

      if (!combined) return {};

      const now = new Date();
      const userMsg: ChatMessage = {
        id: makeId('msg-u'),
        role: 'user',
        text: combined,
        createdAt: now.toISOString(),
      };

      const lastMsg = snapshot.chatMessages[snapshot.chatMessages.length - 1];
      const pendingDraft: ParsedTransactionDraft | null =
        lastMsg?.role === 'assistant' && lastMsg.pendingDraft ? lastMsg.pendingDraft : null;

      const parsed = parseChatInput(combined, pendingDraft, now);
      let createdTx: Transaction | undefined;
      let assistantMsg: ChatMessage;

      const parsedAmount = parsed.kind === 'transaction' ? parsed.draft.amount : undefined;
      if (parsed.kind === 'transaction' && parsedAmount != null) {
        const d = parsed.draft;
        const newTx = buildParsedTransaction(d, parsedAmount, optionalUrl, now);
        createdTx = newTx;
        const cat = getCategoryMeta(newTx.categoryId);
        const merchantSuffix =
          newTx.merchant && newTx.merchant.toLowerCase() !== newTx.title.toLowerCase()
            ? ` (${newTx.merchant})`
            : '';
        const linkNote = newTx.productUrl ? ' com link do produto salvo' : '';
        assistantMsg = {
          id: makeId('msg-a'),
          role: 'assistant',
          text: `Registrado! ${newTx.title}${merchantSuffix} • ${formatSignedBRL(newTx.amount, newTx.type)} em ${cat.label}${linkNote}.`,
          createdAt: new Date(now.getTime() + 1).toISOString(),
          transactionId: newTx.id,
        };
      } else if (parsed.kind === 'needs_amount' || parsed.kind === 'needs_title') {
        assistantMsg = {
          id: makeId('msg-a'),
          role: 'assistant',
          text: parsed.missingPrompt,
          createdAt: new Date(now.getTime() + 1).toISOString(),
          pendingDraft: parsed.draft,
        };
      } else if (parsed.kind === 'attach_link') {
        const recentTx = [...snapshot.transactions].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
        if (recentTx) {
          persist((prev) => ({
            ...prev,
            transactions: prev.transactions.map((t) =>
              t.id === recentTx.id ? { ...t, productUrl: parsed.productUrl } : t,
            ),
            chatMessages: [
              ...prev.chatMessages,
              userMsg,
              {
                id: makeId('msg-a'),
                role: 'assistant',
                text: `Link anexado ao lançamento "${recentTx.title}"!`,
                createdAt: new Date(now.getTime() + 1).toISOString(),
                transactionId: recentTx.id,
              },
            ],
          }));
          const fam = snapshotRef.current.family;
          if (fam) {
            void upsertSyncedTransaction(
              fam.familyId,
              snapshotRef.current.preferences.userName,
              { ...recentTx, productUrl: parsed.productUrl },
            ).catch(() => {});
          }
          return {};
        }
        assistantMsg = {
          id: makeId('msg-a'),
          role: 'assistant',
          text: 'Recebi o link! Me diga também o item e o valor (ex: "camiseta 200 reais") para eu registrar.',
          createdAt: new Date(now.getTime() + 1).toISOString(),
        };
      } else if (parsed.kind === 'query') {
        const metrics = computeDashboardMetrics(
          snapshot.transactions,
          'this_month',
          snapshot.preferences.monthlyLimit,
          now,
        );
        if (parsed.scope === 'balance') {
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: `Seu saldo neste mês está em ${formatBRL(metrics.balance)}.`,
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: 'SALDO DO MÊS',
              value: formatBRL(metrics.balance),
              subtitle: `Entradas: ${formatBRL(metrics.incomeTotal)} • Saídas: ${formatBRL(metrics.expenseTotal)}`,
            },
          };
        } else if (parsed.scope === 'today_expense') {
          const today = toLocalDateISO(now);
          const todayItems = snapshot.transactions.filter((t) => t.type === 'expense' && t.dateISO === today);
          const todaySum = todayItems.reduce((acc, t) => acc + t.amount, 0);
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: todayItems.length === 0
              ? 'Você ainda não registrou gastos hoje.'
              : `Hoje você registrou ${pluralizePt(todayItems.length, 'gasto', 'gastos')}, somando ${formatBRL(todaySum)}.`,
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: 'GASTOS DE HOJE',
              value: formatBRL(todaySum),
              subtitle: pluralizePt(todayItems.length, 'lançamento', 'lançamentos'),
              items: todayItems.slice(0, 4).map((t) => ({
                label: t.merchant ? `${t.title} (${t.merchant})` : t.title,
                amount: formatSignedBRL(t.amount, 'expense'),
                productUrl: t.productUrl,
              })),
            },
          };
        } else if (parsed.scope === 'month_income') {
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: `Suas entradas neste mês somam ${formatBRL(metrics.incomeTotal)}.`,
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: 'TOTAL RECEBIDO NO MÊS',
              value: formatBRL(metrics.incomeTotal),
              subtitle: pluralizePt(metrics.filteredIncome.length, 'entrada', 'entradas'),
            },
          };
        } else if (parsed.scope === 'limit') {
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: `Você utilizou ${metrics.limitUsedPct}% do seu limite de ${formatBRL(snapshot.preferences.monthlyLimit)}.`,
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: 'LIMITE DE GASTOS',
              value: `${metrics.limitUsedPct}% usado`,
              subtitle: `Disponível: ${formatBRL(metrics.limitAvailable)}`,
            },
          };
        } else if (parsed.scope === 'category' && parsed.categoryId) {
          const catMeta = getCategoryMeta(parsed.categoryId);
          const found = metrics.categoryBreakdown.find((c) => c.categoryId === parsed.categoryId);
          const total = found?.amount ?? 0;
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: `Em ${catMeta.label} você gastou ${formatBRL(total)} neste mês.`,
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: `CATEGORIA • ${catMeta.label.toUpperCase()}`,
              value: formatBRL(total),
              subtitle: found ? `${found.percentage.toFixed(1).replace('.', ',')}% dos gastos do mês` : 'Sem gastos neste mês',
            },
          };
        } else if (parsed.scope === 'recent') {
          const items = metrics.filteredAll.slice(0, 4);
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: items.length === 0 ? 'Ainda não há transações neste mês.' : 'Aqui estão suas últimas transações:',
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: 'ÚLTIMAS TRANSAÇÕES',
              value: pluralizePt(metrics.filteredAll.length, 'registro', 'registros'),
              subtitle: 'Neste mês',
              items: items.map((t) => ({
                label: t.merchant ? `${t.title} (${t.merchant})` : t.title,
                amount: formatSignedBRL(t.amount, t.type),
                productUrl: t.productUrl,
              })),
            },
          };
        } else {
          assistantMsg = {
            id: makeId('msg-a'),
            role: 'assistant',
            text: `Neste mês você gastou ${formatBRL(metrics.expenseTotal)} em ${pluralizePt(metrics.filteredExpense.length, 'compra', 'compras')}.`,
            createdAt: new Date(now.getTime() + 1).toISOString(),
            querySummary: {
              title: 'TOTAL GASTO NO MÊS',
              value: formatBRL(metrics.expenseTotal),
              subtitle: `Saldo atual: ${formatBRL(metrics.balance)}`,
            },
          };
        }
      } else if (parsed.kind === 'help') {
        assistantMsg = {
          id: makeId('msg-a'),
          role: 'assistant',
          text: 'Você pode escrever natural e até abreviado: "comprei camiseta shoppe 200 reais", "gastei 35,50 no ifod hj", "recebi salario 6k" ou perguntar "qual meu saldo?". O link do produto é totalmente opcional!',
          createdAt: new Date(now.getTime() + 1).toISOString(),
        };
      } else {
        assistantMsg = {
          id: makeId('msg-a'),
          role: 'assistant',
          text: 'Não peguei o valor ou o item dessa vez. Tente mandar assim: "comprei camiseta shoppe 200 reais" ou "recebi pix 150".',
          createdAt: new Date(now.getTime() + 1).toISOString(),
        };
      }

      persist((prev) => ({
        ...prev,
        transactions: createdTx ? [createdTx, ...prev.transactions] : prev.transactions,
        chatMessages: [...prev.chatMessages, userMsg, assistantMsg],
      }));

      if (createdTx && snapshotRef.current.family) {
        void upsertSyncedTransaction(
          snapshotRef.current.family.familyId,
          snapshotRef.current.preferences.userName,
          createdTx,
        ).catch(() => {});
      }

      return { createdTx };
    },
    [persist, snapshot.chatMessages, snapshot.preferences.monthlyLimit, snapshot.transactions],
  );

  const addRecurringItem = useCallback(
    (item: Omit<RecurringItem, 'id'>) => {
      const created: RecurringItem = { ...item, id: makeId('rec') };
      persist((prev) => ({
        ...prev,
        recurringItems: [created, ...prev.recurringItems],
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        void upsertSyncedRecurringItem(
          fam.familyId,
          snapshotRef.current.preferences.userName,
          created,
        ).catch(() => {});
      }
    },
    [persist],
  );

  const toggleRecurringItem = useCallback(
    (id: string) => {
      const existing = snapshotRef.current.recurringItems.find((r) => r.id === id);
      const updated = existing ? { ...existing, active: !existing.active } : null;
      persist((prev) => ({
        ...prev,
        recurringItems: prev.recurringItems.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
      }));
      const fam = snapshotRef.current.family;
      if (fam && updated) {
        void upsertSyncedRecurringItem(
          fam.familyId,
          snapshotRef.current.preferences.userName,
          updated,
        ).catch(() => {});
      }
    },
    [persist],
  );

  const deleteRecurringItem = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        recurringItems: prev.recurringItems.filter((r) => r.id !== id),
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        void deleteSyncedRecurringByLocalId(fam.familyId, id).catch(() => {});
      }
    },
    [persist],
  );

  const applyRecurringNow = useCallback(
    (id: string): Transaction | null => {
      const found = snapshot.recurringItems.find((r) => r.id === id);
      if (!found) return null;
      return addTransaction({
        type: found.type,
        title: found.title,
        amount: found.amount,
        categoryId: found.categoryId,
        dateISO: toLocalDateISO(),
        paymentMethod: found.paymentMethod,
        source: 'recurring',
      });
    },
    [addTransaction, snapshot.recurringItems],
  );

  const addGoal = useCallback(
    (goal: Omit<GoalItem, 'id'>) => {
      const created: GoalItem = { ...goal, id: makeId('goal') };
      persist((prev) => ({
        ...prev,
        goals: [created, ...prev.goals],
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        void upsertSyncedGoal(
          fam.familyId,
          snapshotRef.current.preferences.userName,
          created,
        ).catch(() => {});
      }
    },
    [persist],
  );

  const contributeGoal = useCallback(
    (id: string, delta: number) => {
      const existing = snapshotRef.current.goals.find((g) => g.id === id);
      const updated = existing
        ? { ...existing, currentAmount: Math.max(0, existing.currentAmount + delta) }
        : null;
      persist((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id ? { ...g, currentAmount: Math.max(0, g.currentAmount + delta) } : g,
        ),
      }));
      const fam = snapshotRef.current.family;
      if (fam && updated) {
        void upsertSyncedGoal(
          fam.familyId,
          snapshotRef.current.preferences.userName,
          updated,
        ).catch(() => {});
      }
    },
    [persist],
  );

  const deleteGoal = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
      const fam = snapshotRef.current.family;
      if (fam) {
        void deleteSyncedGoalByLocalId(fam.familyId, id).catch(() => {});
      }
    },
    [persist],
  );

  const addPaymentMethod = useCallback(
    (pm: Omit<PaymentMethodItem, 'id'>) => {
      persist((prev) => ({
        ...prev,
        paymentMethods: [...prev.paymentMethods, { ...pm, id: makeId('pm') }],
      }));
    },
    [persist],
  );

  const togglePaymentMethod = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        paymentMethods: prev.paymentMethods.map((p) => (p.id === id ? { ...p, active: !p.active } : p)),
      }));
    },
    [persist],
  );

  const deletePaymentMethod = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        paymentMethods: prev.paymentMethods.filter((p) => p.id !== id),
      }));
    },
    [persist],
  );

  const clearChatHistory = useCallback(() => {
    persist((prev) => ({
      ...prev,
      chatMessages: [
        {
          id: makeId('msg-reset'),
          role: 'assistant',
          text: 'Conversa limpa! Mande um novo gasto ou receita (ex: "comprei camiseta shoppe 200 reais").',
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  }, [persist]);

  const clearFamilyChatHistory = useCallback(() => {
    persist((prev) => ({
      ...prev,
      familyChatMessages: [
        {
          id: makeId('msg-fam-reset'),
          role: 'assistant',
          text: 'Chat da Família limpo! Mande um lançamento conjunto ou pergunte "qual nosso saldo?" ou "como estão as metas?".',
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  }, [persist]);

  const sendFamilyChatMessage = useCallback(
    (params: {
      text: string;
      scopeMemberUid: string | 'all';
      activeScopeName: string;
      familyMetrics: FamilyDashboardMetrics;
      optionalUrl?: string;
    }): { createdTx?: Transaction } => {
      const safeOptionalUrl = sanitizeExternalUrl(params.optionalUrl);
      const combined =
        safeOptionalUrl && !params.text.includes(safeOptionalUrl)
          ? `${params.text.trim()} ${safeOptionalUrl}`.trim()
          : params.text.trim();

      if (!combined) return {};

      const now = new Date();
      const userMsg: ChatMessage = {
        id: makeId('msg-fu'),
        role: 'user',
        text: combined,
        createdAt: now.toISOString(),
      };

      const prevMsgs = snapshotRef.current.familyChatMessages ?? [];
      const lastMsg = prevMsgs[prevMsgs.length - 1];
      const pendingDraft: ParsedTransactionDraft | null =
        lastMsg?.role === 'assistant' && lastMsg.pendingDraft ? lastMsg.pendingDraft : null;

      const parsed = parseChatInput(combined, pendingDraft, now);
      let createdTx: Transaction | undefined;
      let assistantMsg: ChatMessage;

      const parsedAmount = parsed.kind === 'transaction' ? parsed.draft.amount : undefined;
      if (parsed.kind === 'transaction' && parsedAmount != null) {
        const newTx = buildParsedTransaction(parsed.draft, parsedAmount, params.optionalUrl, now);
        createdTx = newTx;
        const cat = getCategoryMeta(newTx.categoryId);
        const merchantSuffix =
          newTx.merchant && newTx.merchant.toLowerCase() !== newTx.title.toLowerCase()
            ? ` (${newTx.merchant})`
            : '';
        const linkNote = newTx.productUrl ? ' com link salvo' : '';
        assistantMsg = {
          id: makeId('msg-fa'),
          role: 'assistant',
          text: `Registrado para você e somado na família! ${newTx.title}${merchantSuffix} • ${formatSignedBRL(newTx.amount, newTx.type)} em ${cat.label}${linkNote}.`,
          createdAt: new Date(now.getTime() + 1).toISOString(),
          transactionId: newTx.id,
        };
      } else if (parsed.kind === 'needs_amount' || parsed.kind === 'needs_title') {
        assistantMsg = {
          id: makeId('msg-fa'),
          role: 'assistant',
          text: parsed.missingPrompt,
          createdAt: new Date(now.getTime() + 1).toISOString(),
          pendingDraft: parsed.draft,
        };
      } else if (parsed.kind === 'attach_link') {
        const recentTx = [...snapshotRef.current.transactions].sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : -1,
        )[0];
        if (recentTx) {
          persist((prev) => ({
            ...prev,
            transactions: prev.transactions.map((t) =>
              t.id === recentTx.id ? { ...t, productUrl: parsed.productUrl } : t,
            ),
            familyChatMessages: [
              ...(prev.familyChatMessages ?? []),
              userMsg,
              {
                id: makeId('msg-fa'),
                role: 'assistant',
                text: `Link anexado ao lançamento "${recentTx.title}"!`,
                createdAt: new Date(now.getTime() + 1).toISOString(),
                transactionId: recentTx.id,
              },
            ],
          }));
          const fam = snapshotRef.current.family;
          if (fam) {
            void upsertSyncedTransaction(
              fam.familyId,
              snapshotRef.current.preferences.userName,
              { ...recentTx, productUrl: parsed.productUrl },
            ).catch(() => {});
          }
          return {};
        }
        assistantMsg = {
          id: makeId('msg-fa'),
          role: 'assistant',
          text: 'Recebi o link! Me diga também o item e o valor (ex: "camiseta 200 reais") para eu registrar.',
          createdAt: new Date(now.getTime() + 1).toISOString(),
        };
      } else if (parsed.kind === 'query') {
        const reply = buildFamilyChatReply({
          rawText: combined,
          queryScope: parsed.scope,
          categoryId: parsed.categoryId,
          selectedMemberUid: params.scopeMemberUid,
          activeScopeName: params.activeScopeName,
          familyMetrics: params.familyMetrics,
          transactions: familyTransactions,
          now,
        });
        assistantMsg = {
          id: makeId('msg-fa'),
          role: 'assistant',
          text: reply.text,
          createdAt: new Date(now.getTime() + 1).toISOString(),
          querySummary: reply.querySummary,
        };
      } else if (parsed.kind === 'help') {
        assistantMsg = {
          id: makeId('msg-fa'),
          role: 'assistant',
          text: 'No Chat da Família você pode registrar gastos/ganhos conjuntos ("comprei mercado 180", "recebi freela 500") ou perguntar sobre o escopo selecionado: "qual nosso saldo?", "quanto gastamos hoje?", "como estão as metas?", "quais os fixos?".',
          createdAt: new Date(now.getTime() + 1).toISOString(),
        };
      } else {
        const extraReply = buildFamilyChatReply({
          rawText: combined,
          selectedMemberUid: params.scopeMemberUid,
          activeScopeName: params.activeScopeName,
          familyMetrics: params.familyMetrics,
          transactions: familyTransactions,
          now,
        });
        const looksLikeExtraFamilyQuery = /\b(meta|metas|investimento|investimentos|guardado|fixo|fixos|recorrencia|recorrente|mensalidade|parcela|parcelas|parcelamento|parcelamentos)\b/i.test(
          combined.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
        );
        assistantMsg = looksLikeExtraFamilyQuery
          ? {
              id: makeId('msg-fa'),
              role: 'assistant',
              text: extraReply.text,
              createdAt: new Date(now.getTime() + 1).toISOString(),
              querySummary: extraReply.querySummary,
            }
          : {
              id: makeId('msg-fa'),
              role: 'assistant',
              text: 'Não peguei o valor ou o item dessa vez. Tente mandar assim: "comprei pizza 90 reais", "recebi pix 200" ou "qual nosso saldo?".',
              createdAt: new Date(now.getTime() + 1).toISOString(),
            };
      }

      persist((prev) => ({
        ...prev,
        transactions: createdTx ? [createdTx, ...prev.transactions] : prev.transactions,
        familyChatMessages: [...(prev.familyChatMessages ?? []), userMsg, assistantMsg],
      }));

      if (createdTx && snapshotRef.current.family) {
        void upsertSyncedTransaction(
          snapshotRef.current.family.familyId,
          snapshotRef.current.preferences.userName,
          createdTx,
        ).catch(() => {});
      }

      return { createdTx };
    },
    [familyTransactions, persist],
  );

  const clearAllData = useCallback(async () => {
    leavingFamilyRef.current = true;
    familyUnsubscribeRef.current?.();
    familyUnsubscribeRef.current = null;
    const fam = snapshotRef.current.family;
    const clean = await financeRepository.clearAll();
    snapshotRef.current = clean;
    setSnapshot(clean);
    setFamilyMembers([]);
    setFamilyTransactions([]);
    setFamilyGoals([]);
    setFamilyRecurringItems([]);
    setFamilySyncStatus('idle');
    setFamilyError(null);
    if (fam) {
      await leaveFamilyInCloud(fam.familyId).catch(() => {});
    }
  }, []);

  const previewInvite = useCallback(async (rawInput: string) => {
    const code = extractInviteCodeFromInput(rawInput);
    if (!code) {
      throw new Error('Link ou código de convite inválido.');
    }
    return fetchInvitePreview(code);
  }, []);

  const createFamily = useCallback(
    async (familyName: string, memberName: string) => {
      leavingFamilyRef.current = false;
      const cleanMember = memberName.trim() || snapshotRef.current.preferences.userName || 'Você';
      setFamilySyncStatus('syncing');
      setFamilyError(null);
      try {
        const nextSnap: AppStoreSnapshot = {
          ...snapshotRef.current,
          preferences: { ...snapshotRef.current.preferences, userName: cleanMember },
        };
        const { membership, uid } = await createFamilyInCloud({
          familyName,
          memberName: cleanMember,
          snapshot: nextSnap,
        });
        setCurrentUid(uid);
        persist((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, userName: cleanMember },
          family: membership,
        }));
      } catch (err) {
        setFamilySyncStatus('error');
        const msg = err instanceof Error ? err.message : 'Não foi possível criar a família.';
        setFamilyError(msg);
        throw err;
      }
    },
    [persist],
  );

  const joinFamily = useCallback(
    async (inviteCode: string, memberName: string) => {
      leavingFamilyRef.current = false;
      const cleanCode = extractInviteCodeFromInput(inviteCode) ?? inviteCode.trim();
      const cleanMember = memberName.trim() || snapshotRef.current.preferences.userName || 'Você';
      setFamilySyncStatus('syncing');
      setFamilyError(null);
      try {
        const nextSnap: AppStoreSnapshot = {
          ...snapshotRef.current,
          preferences: { ...snapshotRef.current.preferences, userName: cleanMember },
        };
        const { membership, uid } = await joinFamilyByInvite({
          inviteCode: cleanCode,
          memberName: cleanMember,
          snapshot: nextSnap,
        });
        setCurrentUid(uid);
        setPendingInviteCode(null);
        persist((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, userName: cleanMember },
          family: membership,
        }));
      } catch (err) {
        setFamilySyncStatus('error');
        const msg = err instanceof Error ? err.message : 'Não foi possível entrar na família.';
        setFamilyError(msg);
        throw err;
      }
    },
    [persist],
  );

  const syncFamilyNow = useCallback(async () => {
    const fam = snapshotRef.current.family;
    if (!fam) return;
    setFamilySyncStatus('syncing');
    setFamilyError(null);
    try {
      await syncMemberAndTransactions(fam, snapshotRef.current);
      setFamilySyncStatus('live');
    } catch (err) {
      setFamilySyncStatus('error');
      setFamilyError(err instanceof Error ? err.message : 'Erro ao sincronizar agora.');
    }
  }, []);

  const regenerateInviteLink = useCallback(async (): Promise<string> => {
    const fam = snapshotRef.current.family;
    if (!fam) {
      throw new Error('Você ainda não participa de uma família.');
    }
    const newCode = await regenerateFamilyInviteInCloud(
      fam,
      snapshotRef.current.preferences.userName,
    );
    persist((prev) =>
      prev.family
        ? { ...prev, family: { ...prev.family, inviteCode: newCode } }
        : prev,
    );
    return newCode;
  }, [persist]);

  const leaveFamily = useCallback(async () => {
    leavingFamilyRef.current = true;
    familyUnsubscribeRef.current?.();
    familyUnsubscribeRef.current = null;
    const fam = snapshotRef.current.family;
    // Preserve all personal local transactions, goals, recurringItems, and chatMessages
    persist((prev) => ({
      ...prev,
      family: undefined,
    }));
    setFamilyMembers([]);
    setFamilyTransactions([]);
    setFamilyGoals([]);
    setFamilyRecurringItems([]);
    setFamilySyncStatus('idle');
    setFamilyError(null);
    if (fam) {
      await leaveFamilyInCloud(fam.familyId).catch(() => {});
    }
  }, [persist]);

  const getTransactionById = useCallback(
    (id?: string) => (id ? snapshot.transactions.find((t) => t.id === id) : undefined),
    [snapshot.transactions],
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      loaded,
      snapshot,
      palette,
      period,
      setPeriod,
      drawerOpen,
      openDrawer,
      closeDrawer,
      toggleDarkMode,
      setUserName,
      setMonthlyLimit,
      sendChatMessage,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      attachLinkToTransaction,
      addRecurringItem,
      toggleRecurringItem,
      deleteRecurringItem,
      applyRecurringNow,
      addGoal,
      contributeGoal,
      deleteGoal,
      addPaymentMethod,
      togglePaymentMethod,
      deletePaymentMethod,
      clearChatHistory,
      clearFamilyChatHistory,
      sendFamilyChatMessage,
      clearAllData,
      getTransactionById,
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
    }),
    [
      loaded,
      snapshot,
      palette,
      period,
      drawerOpen,
      openDrawer,
      closeDrawer,
      toggleDarkMode,
      setUserName,
      setMonthlyLimit,
      sendChatMessage,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      attachLinkToTransaction,
      addRecurringItem,
      toggleRecurringItem,
      deleteRecurringItem,
      applyRecurringNow,
      addGoal,
      contributeGoal,
      deleteGoal,
      addPaymentMethod,
      togglePaymentMethod,
      deletePaymentMethod,
      clearChatHistory,
      clearFamilyChatHistory,
      sendFamilyChatMessage,
      clearAllData,
      getTransactionById,
      currentUid,
      familyMembers,
      familyTransactions,
      familyGoals,
      familyRecurringItems,
      familySyncStatus,
      familyError,
      pendingInviteCode,
      previewInvite,
      createFamily,
      joinFamily,
      syncFamilyNow,
      regenerateInviteLink,
      leaveFamily,
    ],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
