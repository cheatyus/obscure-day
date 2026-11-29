import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { Palettes, type ThemePalette } from '@/constants/theme';
import { getCategoryMeta } from '@/data/categories';
import { parseChatInput } from '@/services/chatParser';
import { computeDashboardMetrics } from '@/services/financeCalculations';
import {
  createEmptySnapshot,
  financeRepository,
} from '@/storage/financeRepository';
import type {
  AppStoreSnapshot,
  ChatMessage,
  GoalItem,
  ParsedTransactionDraft,
  PaymentMethodItem,
  PeriodFilter,
  RecurringItem,
  Transaction,
} from '@/types/finance';
import { formatBRL, formatSignedBRL, pluralizePt, sanitizeExternalUrl, toLocalDateISO } from '@/utils/formatters';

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
  clearAllData: () => Promise<void>;
  getTransactionById: (id?: string) => Transaction | undefined;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [loaded, setLoaded] = useState(false);
  const [snapshot, setSnapshot] = useState<AppStoreSnapshot>(() => createEmptySnapshot());
  const [period, setPeriod] = useState<PeriodFilter>('this_month');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    financeRepository.loadSnapshot().then((data) => {
      if (!active) return;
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
      void financeRepository.saveSnapshot(next);
      return next;
    });
  }, []);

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
      return created;
    },
    [persist],
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      persist((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) => {
          if (tx.id !== id) return tx;
          const nextUrl =
            patch.productUrl === undefined
              ? tx.productUrl
              : sanitizeExternalUrl(patch.productUrl);
          return { ...tx, ...patch, productUrl: nextUrl };
        }),
      }));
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
        const newTx: Transaction = {
          id: makeId('tx'),
          type: d.type,
          title: d.title,
          merchant: d.merchant,
          amount: parsedAmount,
          categoryId: d.categoryId,
          dateISO: d.dateISO,
          createdAt: now.toISOString(),
          paymentMethod: d.paymentMethod,
          installments: d.installments,
          productUrl: sanitizeExternalUrl(d.productUrl ?? optionalUrl),
          source: 'chat',
          rawMessage: d.rawMessage,
        };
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

      return { createdTx };
    },
    [persist, snapshot.chatMessages, snapshot.preferences.monthlyLimit, snapshot.transactions],
  );

  const addRecurringItem = useCallback(
    (item: Omit<RecurringItem, 'id'>) => {
      persist((prev) => ({
        ...prev,
        recurringItems: [{ ...item, id: makeId('rec') }, ...prev.recurringItems],
      }));
    },
    [persist],
  );

  const toggleRecurringItem = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        recurringItems: prev.recurringItems.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
      }));
    },
    [persist],
  );

  const deleteRecurringItem = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        recurringItems: prev.recurringItems.filter((r) => r.id !== id),
      }));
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
      persist((prev) => ({
        ...prev,
        goals: [{ ...goal, id: makeId('goal') }, ...prev.goals],
      }));
    },
    [persist],
  );

  const contributeGoal = useCallback(
    (id: string, delta: number) => {
      persist((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id ? { ...g, currentAmount: Math.max(0, g.currentAmount + delta) } : g,
        ),
      }));
    },
    [persist],
  );

  const deleteGoal = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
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

  const clearAllData = useCallback(async () => {
    const clean = await financeRepository.clearAll();
    setSnapshot(clean);
  }, []);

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
      clearAllData,
      getTransactionById,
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
      clearAllData,
      getTransactionById,
    ],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
