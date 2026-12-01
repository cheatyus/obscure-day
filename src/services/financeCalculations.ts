import { CATEGORIES } from '../data/categories.ts';
import type { CategoryId, PeriodFilter, Transaction } from '../types/finance.ts';

export interface CategoryBreakdownItem {
  categoryId: CategoryId;
  label: string;
  color: string;
  amount: number;
  percentage: number;
}

export interface DashboardMetrics<T extends Transaction = Transaction> {
  incomeTotal: number;
  expenseTotal: number;
  balance: number;
  incomeTrendPct: number;
  expenseTrendPct: number;
  limitUsedPct: number;
  limitAvailable: number;
  filteredIncome: T[];
  filteredExpense: T[];
  filteredAll: T[];
  categoryBreakdown: CategoryBreakdownItem[];
}

function getMonthKey(dateISO: string): string {
  return dateISO.slice(0, 7); // YYYY-MM
}

function shiftMonth(date: Date, deltaMonths: number): string {
  const copy = new Date(date.getFullYear(), date.getMonth() + deltaMonths, 1);
  return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}`;
}

export function filterTransactionsByPeriod<T extends Transaction>(
  transactions: T[],
  period: PeriodFilter,
  now: Date = new Date(),
): T[] {
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastMonth = shiftMonth(now, -1);
  const twoMonthsAgo = shiftMonth(now, -2);

  return transactions.filter((tx) => {
    const mKey = getMonthKey(tx.dateISO);
    if (period === 'this_month') return mKey === currentMonth;
    if (period === 'last_month') return mKey === lastMonth;
    if (period === 'last_3_months') {
      return mKey === currentMonth || mKey === lastMonth || mKey === twoMonthsAgo;
    }
    return true;
  });
}

function computeTrendPct(current: number, previous: number): number {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export function computeDashboardMetrics<T extends Transaction>(
  transactions: T[],
  period: PeriodFilter,
  monthlyLimit: number,
  now: Date = new Date(),
): DashboardMetrics<T> {
  const sorted = [...transactions].sort((a, b) => {
    if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });

  const filteredAll = filterTransactionsByPeriod(sorted, period, now);
  const filteredIncome = filteredAll.filter((t) => t.type === 'income');
  const filteredExpense = filteredAll.filter((t) => t.type === 'expense');

  const incomeTotal = filteredIncome.reduce((acc, t) => acc + t.amount, 0);
  const expenseTotal = filteredExpense.reduce((acc, t) => acc + t.amount, 0);
  const balance = incomeTotal - expenseTotal;

  // Comparison period
  const compKey =
    period === 'last_month'
      ? shiftMonth(now, -2)
      : shiftMonth(now, -1);
  const compTxs = sorted.filter((t) => getMonthKey(t.dateISO) === compKey);
  const prevIncome = compTxs.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
  const prevExpense = compTxs.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);

  const limitUsedPct = monthlyLimit > 0 ? Math.round((expenseTotal / monthlyLimit) * 100) : 0;
  const limitAvailable = monthlyLimit > 0 ? monthlyLimit - expenseTotal : 0;

  // Category aggregation for expenses
  const totalsByCategory = new Map<CategoryId, number>();
  for (const tx of filteredExpense) {
    totalsByCategory.set(tx.categoryId, (totalsByCategory.get(tx.categoryId) ?? 0) + tx.amount);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = [...totalsByCategory.entries()]
    .map(([categoryId, amount]) => {
      const meta = CATEGORIES[categoryId] ?? CATEGORIES.outros;
      const percentage = expenseTotal > 0 ? (amount / expenseTotal) * 100 : 0;
      return {
        categoryId,
        label: meta.label,
        color: meta.color,
        amount,
        percentage,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    incomeTotal,
    expenseTotal,
    balance,
    incomeTrendPct: period === 'all' ? 0 : computeTrendPct(incomeTotal, prevIncome),
    expenseTrendPct: period === 'all' ? 0 : computeTrendPct(expenseTotal, prevExpense),
    limitUsedPct,
    limitAvailable,
    filteredIncome,
    filteredExpense,
    filteredAll,
    categoryBreakdown,
  };
}
