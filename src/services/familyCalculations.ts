import {
  computeDashboardMetrics,
  filterTransactionsByPeriod,
  type DashboardMetrics,
} from './financeCalculations.ts';
import type {
  FamilyMember,
  FamilyTransaction,
  PeriodFilter,
} from '../types/finance.ts';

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
  totalGoalsCount: number;
  totalGoalsSaved: number;
  totalGoalsTarget: number;
  totalRecurringExpense: number;
  totalRecurringIncome: number;
  combinedMonthlyLimit: number;
}

export function computeFamilyMetrics(
  members: FamilyMember[],
  transactions: FamilyTransaction[],
  period: PeriodFilter,
  selectedMemberUid: string | 'all',
  now: Date = new Date(),
): FamilyDashboardMetrics {
  const combinedLimit = members.reduce((sum, m) => sum + Math.max(0, m.monthlyLimit || 0), 0);
  const combinedMetrics = computeDashboardMetrics(transactions, period, combinedLimit, now);

  const periodTxs = filterTransactionsByPeriod(transactions, period, now);

  // Preserve member list plus any transaction owner not yet present in members list
  const memberMap = new Map<string, FamilyMember>();
  for (const m of members) {
    memberMap.set(m.uid, m);
  }
  for (const tx of periodTxs) {
    if (!memberMap.has(tx.ownerUid)) {
      memberMap.set(tx.ownerUid, {
        uid: tx.ownerUid,
        name: tx.ownerName || 'Membro',
        role: 'member',
        inviteCodeUsed: '',
        joinedAt: tx.createdAt,
        syncedAt: tx.updatedAt,
        monthlyLimit: 0,
        accentColor: '#38BDF8',
        goalsCount: 0,
        goalsTotalSaved: 0,
        goalsTotalTarget: 0,
        recurringExpenseTotal: 0,
        recurringIncomeTotal: 0,
      });
    }
  }

  const totalFamilyExpense = combinedMetrics.expenseTotal;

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
        goalsCount: m.goalsCount || 0,
        goalsTotalSaved: m.goalsTotalSaved || 0,
        goalsTotalTarget: m.goalsTotalTarget || 0,
        recurringExpenseTotal: m.recurringExpenseTotal || 0,
        recurringIncomeTotal: m.recurringIncomeTotal || 0,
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
  const selectedMember = isAll ? undefined : memberMap.get(selectedMemberUid);
  const scopedLimit = isAll ? combinedLimit : selectedMember?.monthlyLimit ?? 0;

  const scopedMetrics = computeDashboardMetrics(scopedTxs, period, scopedLimit, now);

  const scopedMembers = isAll
    ? [...memberMap.values()]
    : selectedMember
      ? [selectedMember]
      : [];

  return {
    combinedMetrics,
    scopedMetrics,
    memberSummaries,
    totalGoalsCount: scopedMembers.reduce((sum, m) => sum + (m.goalsCount || 0), 0),
    totalGoalsSaved: scopedMembers.reduce((sum, m) => sum + (m.goalsTotalSaved || 0), 0),
    totalGoalsTarget: scopedMembers.reduce((sum, m) => sum + (m.goalsTotalTarget || 0), 0),
    totalRecurringExpense: scopedMembers.reduce((sum, m) => sum + (m.recurringExpenseTotal || 0), 0),
    totalRecurringIncome: scopedMembers.reduce((sum, m) => sum + (m.recurringIncomeTotal || 0), 0),
    combinedMonthlyLimit: scopedLimit,
  };
}
