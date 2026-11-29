import assert from 'node:assert/strict';
import test from 'node:test';
import type { Transaction } from '../types/finance.ts';
import { computeDashboardMetrics } from './financeCalculations.ts';

const NOW = new Date('2026-11-28T12:00:00-03:00');

const SAMPLE: Transaction[] = [
  {
    id: '1',
    type: 'income',
    title: 'Salário',
    amount: 6000,
    categoryId: 'salario',
    dateISO: '2026-11-05',
    createdAt: '2026-11-05T10:00:00Z',
    paymentMethod: 'Pix',
    source: 'recurring',
  },
  {
    id: '2',
    type: 'expense',
    title: 'Escola',
    amount: 1000,
    categoryId: 'educacao',
    dateISO: '2026-11-06',
    createdAt: '2026-11-06T10:00:00Z',
    paymentMethod: 'Boleto',
    source: 'recurring',
  },
  {
    id: '3',
    type: 'expense',
    title: 'Camiseta',
    merchant: 'Shopee',
    amount: 200,
    categoryId: 'vestuario',
    dateISO: '2026-11-28',
    createdAt: '2026-11-28T10:00:00Z',
    paymentMethod: 'Pix',
    productUrl: 'https://shopee.com.br/camiseta',
    source: 'chat',
  },
  {
    id: '4',
    type: 'expense',
    title: 'Mercado mês passado',
    amount: 600,
    categoryId: 'alimentacao',
    dateISO: '2026-10-15',
    createdAt: '2026-10-15T10:00:00Z',
    paymentMethod: 'Débito',
    source: 'manual',
  },
];

test('computes current month totals, balance, limit, and category shares', () => {
  const m = computeDashboardMetrics(SAMPLE, 'this_month', 1000, NOW);
  assert.equal(m.incomeTotal, 6000);
  assert.equal(m.expenseTotal, 1200);
  assert.equal(m.balance, 4800);
  assert.equal(m.limitUsedPct, 120);
  assert.equal(m.limitAvailable, -200);
  assert.equal(m.expenseTrendPct, 100); // 1200 vs 600
  assert.equal(m.categoryBreakdown.length, 2);
  assert.equal(m.categoryBreakdown[0].categoryId, 'educacao');
  assert.ok(Math.abs(m.categoryBreakdown[0].percentage - 83.333) < 0.1);
});

test('handles empty transactions cleanly without NaN or Infinity', () => {
  const m = computeDashboardMetrics([], 'this_month', 0, NOW);
  assert.equal(m.incomeTotal, 0);
  assert.equal(m.expenseTotal, 0);
  assert.equal(m.balance, 0);
  assert.equal(m.limitUsedPct, 0);
  assert.equal(m.categoryBreakdown.length, 0);
});

test('keeps limit percentage at 0 when monthlyLimit is unset (0) even with expenses', () => {
  const m = computeDashboardMetrics(SAMPLE, 'this_month', 0, NOW);
  assert.equal(m.expenseTotal, 1200);
  assert.equal(m.limitUsedPct, 0);
  assert.equal(m.limitAvailable, 0);
});
