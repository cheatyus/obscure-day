import { CATEGORY_LIST, getCategoryMeta } from '../data/categories.ts';
import {
  computeDashboardMetrics,
  filterTransactionsByPeriod,
  type DashboardMetrics,
} from './financeCalculations.ts';
import type { ChatQueryScope } from './chatParser.ts';
import type {
  CategoryId,
  ChatQuerySummary,
  FamilyGoal,
  FamilyMember,
  FamilyRecurringItem,
  FamilyTransaction,
  PeriodFilter,
  TransactionType,
} from '../types/finance.ts';
import {
  formatBRL,
  formatPercent,
  formatSignedBRL,
  pluralizePt,
  toLocalDateISO,
} from '../utils/formatters.ts';

export interface MemberPeriodSummary {
  uid: string;
  name: string;
  role: 'owner' | 'member';
  accentColor: string;
  incomeTotal: number;
  expenseTotal: number;
  balance: number;
  txCount: number;
  expenseSharePct: number;
  monthlyLimit: number;
  goalsCount: number;
  goalsTotalSaved: number;
  goalsTotalTarget: number;
  recurringExpenseTotal: number;
  recurringIncomeTotal: number;
}

export interface FamilyDashboardMetrics {
  combinedMetrics: DashboardMetrics<FamilyTransaction>;
  scopedMetrics: DashboardMetrics<FamilyTransaction>;
  memberSummaries: MemberPeriodSummary[];
  scopedGoals: FamilyGoal[];
  scopedRecurringItems: FamilyRecurringItem[];
  totalGoalsCount: number;
  totalGoalsSaved: number;
  totalGoalsTarget: number;
  totalRecurringExpense: number;
  totalRecurringIncome: number;
  combinedMonthlyLimit: number;
}

export interface FamilyCategorySummaryRow {
  categoryId: CategoryId;
  label: string;
  color: string;
  type: TransactionType | 'both';
  total: number;
  count: number;
}

export interface FamilyInstallmentSummary {
  items: FamilyTransaction[];
  monthlyCommitment: number;
  count: number;
}

export function computeFamilyMetrics(
  members: FamilyMember[],
  transactions: FamilyTransaction[],
  period: PeriodFilter,
  selectedMemberUid: string | 'all',
  now: Date = new Date(),
  goals: FamilyGoal[] = [],
  recurringItems: FamilyRecurringItem[] = [],
): FamilyDashboardMetrics {
  const combinedLimit = members.reduce((sum, m) => sum + Math.max(0, m.monthlyLimit || 0), 0);
  const combinedMetrics = computeDashboardMetrics(transactions, period, combinedLimit, now);

  const periodTxs = filterTransactionsByPeriod(transactions, period, now);

  // Preserve member list plus any transaction/goal/recurring owner not yet present in members list
  const memberMap = new Map<string, FamilyMember>();
  for (const m of members) {
    memberMap.set(m.uid, m);
  }
  const ensureMemberEntry = (ownerUid: string, ownerName?: string, updatedAt?: string) => {
    if (!ownerUid || memberMap.has(ownerUid)) return;
    memberMap.set(ownerUid, {
      uid: ownerUid,
      name: ownerName || 'Membro',
      role: 'member',
      inviteCodeUsed: '',
      joinedAt: updatedAt || now.toISOString(),
      syncedAt: updatedAt || now.toISOString(),
      monthlyLimit: 0,
      accentColor: '#38BDF8',
      goalsCount: 0,
      goalsTotalSaved: 0,
      goalsTotalTarget: 0,
      recurringExpenseTotal: 0,
      recurringIncomeTotal: 0,
    });
  };
  for (const tx of periodTxs) {
    ensureMemberEntry(tx.ownerUid, tx.ownerName, tx.updatedAt);
  }
  for (const g of goals) {
    ensureMemberEntry(g.ownerUid, g.ownerName, g.updatedAt);
  }
  for (const r of recurringItems) {
    ensureMemberEntry(r.ownerUid, r.ownerName, r.updatedAt);
  }

  const totalFamilyExpense = combinedMetrics.expenseTotal;

  const resolveMemberGoalsAndRecurring = (m: FamilyMember) => {
    const memberGoals = goals.filter((g) => g.ownerUid === m.uid);
    const memberRecs = recurringItems.filter((r) => r.ownerUid === m.uid);
    const hasGoalDocs = memberGoals.length > 0;
    const hasRecDocs = memberRecs.length > 0;

    return {
      goalsCount: hasGoalDocs ? memberGoals.length : m.goalsCount || 0,
      goalsTotalSaved: hasGoalDocs
        ? memberGoals.reduce((acc, g) => acc + Math.max(0, g.currentAmount || 0), 0)
        : m.goalsTotalSaved || 0,
      goalsTotalTarget: hasGoalDocs
        ? memberGoals.reduce((acc, g) => acc + Math.max(0, g.targetAmount || 0), 0)
        : m.goalsTotalTarget || 0,
      recurringExpenseTotal: hasRecDocs
        ? memberRecs
            .filter((r) => r.active && r.type === 'expense')
            .reduce((acc, r) => acc + Math.max(0, r.amount || 0), 0)
        : m.recurringExpenseTotal || 0,
      recurringIncomeTotal: hasRecDocs
        ? memberRecs
            .filter((r) => r.active && r.type === 'income')
            .reduce((acc, r) => acc + Math.max(0, r.amount || 0), 0)
        : m.recurringIncomeTotal || 0,
    };
  };

  const memberSummaries: MemberPeriodSummary[] = [...memberMap.values()]
    .map((m) => {
      const ownTxs = periodTxs.filter((tx) => tx.ownerUid === m.uid);
      const incomeTotal = ownTxs
        .filter((t) => t.type === 'income')
        .reduce((acc, t) => acc + t.amount, 0);
      const expenseTotal = ownTxs
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0);
      const balance = incomeTotal - expenseTotal;
      const expenseSharePct =
        totalFamilyExpense > 0 ? Math.round((expenseTotal / totalFamilyExpense) * 100) : 0;
      const extraStats = resolveMemberGoalsAndRecurring(m);

      return {
        uid: m.uid,
        name: m.name,
        role: m.role,
        accentColor: m.accentColor,
        incomeTotal,
        expenseTotal,
        balance,
        txCount: ownTxs.length,
        expenseSharePct,
        monthlyLimit: m.monthlyLimit || 0,
        ...extraStats,
      };
    })
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
      return b.expenseTotal + b.incomeTotal - (a.expenseTotal + a.incomeTotal);
    });

  const isAll = selectedMemberUid === 'all';
  const scopedTxs = isAll
    ? transactions
    : transactions.filter((tx) => tx.ownerUid === selectedMemberUid);
  const scopedGoals = isAll ? goals : goals.filter((g) => g.ownerUid === selectedMemberUid);
  const scopedRecurringItems = isAll
    ? recurringItems
    : recurringItems.filter((r) => r.ownerUid === selectedMemberUid);

  const selectedMemberSummary = isAll
    ? undefined
    : memberSummaries.find((m) => m.uid === selectedMemberUid);
  const scopedLimit = isAll ? combinedLimit : selectedMemberSummary?.monthlyLimit ?? 0;

  const scopedMetrics = computeDashboardMetrics(scopedTxs, period, scopedLimit, now);

  const scopedMembers = isAll
    ? memberSummaries
    : selectedMemberSummary
      ? [selectedMemberSummary]
      : [];

  return {
    combinedMetrics,
    scopedMetrics,
    memberSummaries,
    scopedGoals,
    scopedRecurringItems,
    totalGoalsCount: scopedMembers.reduce((sum, m) => sum + m.goalsCount, 0),
    totalGoalsSaved: scopedMembers.reduce((sum, m) => sum + m.goalsTotalSaved, 0),
    totalGoalsTarget: scopedMembers.reduce((sum, m) => sum + m.goalsTotalTarget, 0),
    totalRecurringExpense: scopedMembers.reduce((sum, m) => sum + m.recurringExpenseTotal, 0),
    totalRecurringIncome: scopedMembers.reduce((sum, m) => sum + m.recurringIncomeTotal, 0),
    combinedMonthlyLimit: scopedLimit,
  };
}

export function computeFamilyCategoryRows(
  transactions: FamilyTransaction[],
  selectedMemberUid: string | 'all',
): FamilyCategorySummaryRow[] {
  const scoped =
    selectedMemberUid === 'all'
      ? transactions
      : transactions.filter((tx) => tx.ownerUid === selectedMemberUid);

  const totals = new Map<CategoryId, { total: number; count: number }>();
  for (const tx of scoped) {
    const cur = totals.get(tx.categoryId) ?? { total: 0, count: 0 };
    cur.total += tx.amount;
    cur.count += 1;
    totals.set(tx.categoryId, cur);
  }

  return CATEGORY_LIST.map((cat) => {
    const info = totals.get(cat.id) ?? { total: 0, count: 0 };
    return {
      categoryId: cat.id,
      label: cat.label,
      color: cat.color,
      type: cat.type,
      total: info.total,
      count: info.count,
    };
  });
}

export function computeFamilyInstallments(
  transactions: FamilyTransaction[],
  selectedMemberUid: string | 'all',
): FamilyInstallmentSummary {
  const items = transactions
    .filter(
      (t) =>
        (selectedMemberUid === 'all' || t.ownerUid === selectedMemberUid) &&
        t.installments &&
        t.installments.total > 1,
    )
    .sort((a, b) => {
      if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? 1 : -1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });

  const monthlyCommitment = items.reduce(
    (acc, t) => acc + (t.installments?.perInstallment ?? 0),
    0,
  );

  return {
    items,
    monthlyCommitment,
    count: items.length,
  };
}

export function detectExtraFamilyQuery(
  rawText: string,
): 'goals' | 'recurring' | 'installments' | null {
  const normalized = rawText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized.includes('?') && !/\b(como|quais|qual|quanto|ver|mostrar|resumo)\b/.test(normalized)) {
    return null;
  }
  if (/\b(meta|metas|investimento|investimentos|guardado)\b/.test(normalized)) {
    return 'goals';
  }
  if (/\b(fixo|fixos|recorrencia|recorrente|mensalidade)\b/.test(normalized)) {
    return 'recurring';
  }
  if (/\b(parcela|parcelas|parcelamento|parcelamentos)\b/.test(normalized)) {
    return 'installments';
  }
  return null;
}

export function buildFamilyChatReply(params: {
  rawText: string;
  queryScope?: ChatQueryScope;
  categoryId?: CategoryId;
  selectedMemberUid: string | 'all';
  activeScopeName: string;
  familyMetrics: FamilyDashboardMetrics;
  transactions: FamilyTransaction[];
  now?: Date;
}): { text: string; querySummary: ChatQuerySummary } {
  const {
    rawText,
    queryScope,
    categoryId,
    selectedMemberUid,
    activeScopeName,
    familyMetrics,
    transactions,
    now = new Date(),
  } = params;

  const isAll = selectedMemberUid === 'all';
  const scopeTag = isAll ? 'Família (Todos juntos)' : activeScopeName;
  const scopedMetrics = familyMetrics.scopedMetrics;
  const scopedTxs = isAll
    ? transactions
    : transactions.filter((t) => t.ownerUid === selectedMemberUid);

  const extra = !queryScope ? detectExtraFamilyQuery(rawText) : null;

  if (extra === 'goals') {
    const pct =
      familyMetrics.totalGoalsTarget > 0
        ? Math.min(100, (familyMetrics.totalGoalsSaved / familyMetrics.totalGoalsTarget) * 100)
        : 0;
    return {
      text: `Em ${scopeTag}, vocês têm ${pluralizePt(familyMetrics.totalGoalsCount, 'meta ativa', 'metas ativas')} com ${formatBRL(familyMetrics.totalGoalsSaved)} guardados de ${formatBRL(familyMetrics.totalGoalsTarget)}.`,
      querySummary: {
        title: `METAS & INVESTIMENTOS • ${scopeTag.toUpperCase()}`,
        value: formatBRL(familyMetrics.totalGoalsSaved),
        subtitle: `Meta total: ${formatBRL(familyMetrics.totalGoalsTarget)} (${formatPercent(pct)})`,
        items: familyMetrics.scopedGoals.slice(0, 4).map((g) => ({
          label: `${g.title} (${g.ownerName})`,
          amount: `${formatBRL(g.currentAmount)} / ${formatBRL(g.targetAmount)}`,
        })),
      },
    };
  }

  if (extra === 'recurring') {
    return {
      text: `Os gastos fixos mensais de ${scopeTag} somam ${formatBRL(familyMetrics.totalRecurringExpense)} e as receitas fixas ${formatBRL(familyMetrics.totalRecurringIncome)}.`,
      querySummary: {
        title: `FIXOS MENSAIS • ${scopeTag.toUpperCase()}`,
        value: formatBRL(familyMetrics.totalRecurringExpense),
        subtitle: `Receitas fixas: ${formatBRL(familyMetrics.totalRecurringIncome)} • ${pluralizePt(familyMetrics.scopedRecurringItems.length, 'item', 'itens')}`,
        items: familyMetrics.scopedRecurringItems.slice(0, 4).map((r) => ({
          label: `${r.title} (${r.ownerName})`,
          amount: formatSignedBRL(r.amount, r.type),
        })),
      },
    };
  }

  if (extra === 'installments') {
    const inst = computeFamilyInstallments(transactions, selectedMemberUid);
    return {
      text: `Em ${scopeTag}, há ${pluralizePt(inst.count, 'compra parcelada ativa', 'compras parceladas ativas')} somando ${formatBRL(inst.monthlyCommitment)} por mês.`,
      querySummary: {
        title: `PARCELAMENTOS • ${scopeTag.toUpperCase()}`,
        value: formatBRL(inst.monthlyCommitment),
        subtitle: `${pluralizePt(inst.count, 'parcelamento ativo', 'parcelamentos ativos')} por mês`,
        items: inst.items.slice(0, 4).map((t) => ({
          label: `${t.title} (${t.ownerName}) • ${t.installments?.current}/${t.installments?.total}x`,
          amount: formatBRL(t.installments?.perInstallment ?? t.amount),
          productUrl: t.productUrl,
        })),
      },
    };
  }

  if (queryScope === 'balance') {
    return {
      text: `O saldo neste mês (${scopeTag}) está em ${formatBRL(scopedMetrics.balance)}.`,
      querySummary: {
        title: `SALDO DO MÊS • ${scopeTag.toUpperCase()}`,
        value: formatBRL(scopedMetrics.balance),
        subtitle: `Entradas: ${formatBRL(scopedMetrics.incomeTotal)} • Saídas: ${formatBRL(scopedMetrics.expenseTotal)}`,
        items: isAll
          ? familyMetrics.memberSummaries.map((m) => ({
              label: m.name,
              amount: formatBRL(m.balance),
            }))
          : undefined,
      },
    };
  }

  if (queryScope === 'today_expense') {
    const today = toLocalDateISO(now);
    const todayItems = scopedTxs.filter((t) => t.type === 'expense' && t.dateISO === today);
    const todaySum = todayItems.reduce((acc, t) => acc + t.amount, 0);
    return {
      text:
        todayItems.length === 0
          ? `Nenhum gasto registrado hoje em ${scopeTag}.`
          : `Hoje em ${scopeTag} foram ${pluralizePt(todayItems.length, 'gasto', 'gastos')}, somando ${formatBRL(todaySum)}.`,
      querySummary: {
        title: `GASTOS DE HOJE • ${scopeTag.toUpperCase()}`,
        value: formatBRL(todaySum),
        subtitle: pluralizePt(todayItems.length, 'lançamento', 'lançamentos'),
        items: todayItems.slice(0, 4).map((t) => ({
          label: `${t.title} (${t.ownerName})`,
          amount: formatSignedBRL(t.amount, 'expense'),
          productUrl: t.productUrl,
        })),
      },
    };
  }

  if (queryScope === 'month_income') {
    return {
      text: `As entradas no mês (${scopeTag}) somam ${formatBRL(scopedMetrics.incomeTotal)}.`,
      querySummary: {
        title: `TOTAL RECEBIDO • ${scopeTag.toUpperCase()}`,
        value: formatBRL(scopedMetrics.incomeTotal),
        subtitle: pluralizePt(scopedMetrics.filteredIncome.length, 'entrada', 'entradas'),
        items: isAll
          ? familyMetrics.memberSummaries.map((m) => ({
              label: m.name,
              amount: `+${formatBRL(m.incomeTotal)}`,
            }))
          : undefined,
      },
    };
  }

  if (queryScope === 'limit') {
    return {
      text:
        familyMetrics.combinedMonthlyLimit > 0
          ? `O uso do limite (${scopeTag}) está em ${scopedMetrics.limitUsedPct}% de ${formatBRL(familyMetrics.combinedMonthlyLimit)}.`
          : `Ainda não há limite mensal definido para ${scopeTag}.`,
      querySummary: {
        title: `LIMITE DE GASTOS • ${scopeTag.toUpperCase()}`,
        value:
          familyMetrics.combinedMonthlyLimit > 0
            ? `${scopedMetrics.limitUsedPct}% usado`
            : formatBRL(scopedMetrics.expenseTotal),
        subtitle:
          familyMetrics.combinedMonthlyLimit > 0
            ? `Disponível: ${formatBRL(scopedMetrics.limitAvailable)}`
            : 'Ajuste o limite mensal em Análises',
      },
    };
  }

  if (queryScope === 'category' && categoryId) {
    const catMeta = getCategoryMeta(categoryId);
    const found = scopedMetrics.categoryBreakdown.find((c) => c.categoryId === categoryId);
    const total = found?.amount ?? 0;
    return {
      text: `Em ${catMeta.label} (${scopeTag}), os gastos somam ${formatBRL(total)} neste período.`,
      querySummary: {
        title: `${catMeta.label.toUpperCase()} • ${scopeTag.toUpperCase()}`,
        value: formatBRL(total),
        subtitle: found
          ? `${formatPercent(found.percentage)} dos gastos`
          : 'Sem gastos nesta categoria',
      },
    };
  }

  if (queryScope === 'recent') {
    const items = scopedMetrics.filteredAll.slice(0, 4);
    return {
      text:
        items.length === 0
          ? `Ainda não há transações neste período para ${scopeTag}.`
          : `Últimas transações de ${scopeTag}:`,
      querySummary: {
        title: `ÚLTIMAS TRANSAÇÕES • ${scopeTag.toUpperCase()}`,
        value: pluralizePt(scopedMetrics.filteredAll.length, 'registro', 'registros'),
        subtitle: scopeTag,
        items: items.map((t) => ({
          label: `${t.title} (${t.ownerName})`,
          amount: formatSignedBRL(t.amount, t.type),
          productUrl: t.productUrl,
        })),
      },
    };
  }

  return {
    text: `Os gastos em ${scopeTag} somam ${formatBRL(scopedMetrics.expenseTotal)} em ${pluralizePt(scopedMetrics.filteredExpense.length, 'compra', 'compras')}.`,
    querySummary: {
      title: `TOTAL GASTO • ${scopeTag.toUpperCase()}`,
      value: formatBRL(scopedMetrics.expenseTotal),
      subtitle: `Saldo atual: ${formatBRL(scopedMetrics.balance)}`,
      items: isAll
        ? familyMetrics.memberSummaries.map((m) => ({
            label: m.name,
            amount: `-${formatBRL(m.expenseTotal)}`,
          }))
        : undefined,
    },
  };
}
