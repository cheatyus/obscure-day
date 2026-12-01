import assert from 'node:assert/strict';
import test from 'node:test';
import { computeFamilyMetrics } from './familyCalculations.ts';
import {
  buildAppInviteUrl,
  buildWebInviteUrl,
  extractInviteCodeFromInput,
  generateInviteCode,
  isValidInviteCode,
} from './familyInviteLink.ts';
import type { FamilyMember, FamilyTransaction } from '../types/finance.ts';

test('generates valid invite codes and parses all web, app, and raw formats', () => {
  const code = generateInviteCode(16);
  assert.equal(isValidInviteCode(code), true);
  assert.equal(code.length, 16);

  const webUrl = buildWebInviteUrl(code);
  const appUrl = buildAppInviteUrl(code);

  assert.equal(extractInviteCodeFromInput(webUrl), code);
  assert.equal(extractInviteCodeFromInput(appUrl), code);
  assert.equal(extractInviteCodeFromInput(code), code);
  assert.equal(extractInviteCodeFromInput(`https://cheatyus.github.io/obscure-day/familia?invite=${code}`), code);
  assert.equal(extractInviteCodeFromInput('invalid short'), null);
  assert.equal(extractInviteCodeFromInput(''), null);
});

test('computes combined family metrics and separated per-member summaries accurately', () => {
  const now = new Date(2026, 10, 15, 12, 0, 0); // 2026-11
  const members: FamilyMember[] = [
    {
      uid: 'uid-owner',
      name: 'Henrique',
      role: 'owner',
      inviteCodeUsed: 'AbCdEfGh12345678',
      joinedAt: '2026-11-01T10:00:00Z',
      syncedAt: '2026-11-15T10:00:00Z',
      monthlyLimit: 2000,
      accentColor: '#2CA622',
      goalsCount: 1,
      goalsTotalSaved: 500,
      goalsTotalTarget: 2000,
      recurringExpenseTotal: 600,
      recurringIncomeTotal: 4000,
    },
    {
      uid: 'uid-partner',
      name: 'Namorada',
      role: 'member',
      inviteCodeUsed: 'AbCdEfGh12345678',
      joinedAt: '2026-11-02T10:00:00Z',
      syncedAt: '2026-11-15T10:00:00Z',
      monthlyLimit: 1500,
      accentColor: '#38BDF8',
      goalsCount: 2,
      goalsTotalSaved: 1200,
      goalsTotalTarget: 3000,
      recurringExpenseTotal: 350,
      recurringIncomeTotal: 3200,
    },
  ];

  const txs: FamilyTransaction[] = [
    {
      id: 'tx-1',
      originalTxId: 'tx-1',
      ownerUid: 'uid-owner',
      ownerName: 'Henrique',
      type: 'income',
      title: 'Salário',
      amount: 4000,
      categoryId: 'salario',
      dateISO: '2026-11-05',
      createdAt: '2026-11-05T10:00:00Z',
      updatedAt: '2026-11-05T10:00:00Z',
      paymentMethod: 'Pix',
      source: 'chat',
    },
    {
      id: 'tx-2',
      originalTxId: 'tx-2',
      ownerUid: 'uid-owner',
      ownerName: 'Henrique',
      type: 'expense',
      title: 'Camiseta Shopee',
      amount: 200,
      categoryId: 'vestuario',
      dateISO: '2026-11-10',
      createdAt: '2026-11-10T10:00:00Z',
      updatedAt: '2026-11-10T10:00:00Z',
      paymentMethod: 'Pix',
      source: 'chat',
    },
    {
      id: 'tx-3',
      originalTxId: 'tx-3',
      ownerUid: 'uid-partner',
      ownerName: 'Namorada',
      type: 'income',
      title: 'Freela Design',
      amount: 1500,
      categoryId: 'freela',
      dateISO: '2026-11-08',
      createdAt: '2026-11-08T10:00:00Z',
      updatedAt: '2026-11-08T10:00:00Z',
      paymentMethod: 'Pix',
      source: 'manual',
    },
    {
      id: 'tx-4',
      originalTxId: 'tx-4',
      ownerUid: 'uid-partner',
      ownerName: 'Namorada',
      type: 'expense',
      title: 'Mercado',
      amount: 600,
      categoryId: 'alimentacao',
      dateISO: '2026-11-11',
      createdAt: '2026-11-11T10:00:00Z',
      updatedAt: '2026-11-11T10:00:00Z',
      paymentMethod: 'Crédito',
      source: 'chat',
    },
  ];

  const allMetrics = computeFamilyMetrics(members, txs, 'this_month', 'all', now);
  assert.equal(allMetrics.combinedMetrics.incomeTotal, 5500);
  assert.equal(allMetrics.combinedMetrics.expenseTotal, 800);
  assert.equal(allMetrics.combinedMetrics.balance, 4700);
  assert.equal(allMetrics.totalGoalsCount, 3);
  assert.equal(allMetrics.totalGoalsSaved, 1700);
  assert.equal(allMetrics.totalRecurringExpense, 950);
  assert.equal(allMetrics.memberSummaries.length, 2);

  const ownerSummary = allMetrics.memberSummaries.find((m) => m.uid === 'uid-owner');
  const partnerSummary = allMetrics.memberSummaries.find((m) => m.uid === 'uid-partner');
  assert.equal(ownerSummary?.incomeTotal, 4000);
  assert.equal(ownerSummary?.expenseTotal, 200);
  assert.equal(ownerSummary?.expenseSharePct, 25);
  assert.equal(partnerSummary?.incomeTotal, 1500);
  assert.equal(partnerSummary?.expenseTotal, 600);
  assert.equal(partnerSummary?.expenseSharePct, 75);

  const partnerScoped = computeFamilyMetrics(members, txs, 'this_month', 'uid-partner', now);
  assert.equal(partnerScoped.scopedMetrics.incomeTotal, 1500);
  assert.equal(partnerScoped.scopedMetrics.expenseTotal, 600);
  assert.equal(partnerScoped.scopedMetrics.balance, 900);
  assert.equal(partnerScoped.memberSummaries.length, 2);
});
