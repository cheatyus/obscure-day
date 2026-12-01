import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFamilyChatReply,
  computeFamilyCategoryRows,
  computeFamilyInstallments,
  computeFamilyMetrics,
} from './familyCalculations.ts';
import {
  buildAppInviteUrl,
  buildWebInviteUrl,
  extractInviteCodeFromInput,
  generateInviteCode,
  isValidInviteCode,
} from './familyInviteLink.ts';
import type {
  FamilyGoal,
  FamilyMember,
  FamilyRecurringItem,
  FamilyTransaction,
} from '../types/finance.ts';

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

test('aggregates live family goals, fixos, categories, installments, and Chat AI queries across all vs individual members', () => {
  const now = new Date(2026, 10, 15, 12, 0, 0);
  const members: FamilyMember[] = [
    {
      uid: 'uid-a',
      name: 'Lucas',
      role: 'owner',
      inviteCodeUsed: 'AbCdEfGh12345678',
      joinedAt: '2026-11-01T10:00:00Z',
      syncedAt: '2026-11-15T10:00:00Z',
      monthlyLimit: 3000,
      accentColor: '#2CA622',
      goalsCount: 0,
      goalsTotalSaved: 0,
      goalsTotalTarget: 0,
      recurringExpenseTotal: 0,
      recurringIncomeTotal: 0,
    },
    {
      uid: 'uid-b',
      name: 'Ana',
      role: 'member',
      inviteCodeUsed: 'AbCdEfGh12345678',
      joinedAt: '2026-11-02T10:00:00Z',
      syncedAt: '2026-11-15T10:00:00Z',
      monthlyLimit: 2000,
      accentColor: '#38BDF8',
      goalsCount: 0,
      goalsTotalSaved: 0,
      goalsTotalTarget: 0,
      recurringExpenseTotal: 0,
      recurringIncomeTotal: 0,
    },
  ];

  const txs: FamilyTransaction[] = [
    {
      id: 't1',
      originalTxId: 't1',
      ownerUid: 'uid-a',
      ownerName: 'Lucas',
      type: 'expense',
      title: 'Celular',
      amount: 2400,
      categoryId: 'tecnologia',
      dateISO: '2026-11-15',
      createdAt: '2026-11-15T10:00:00Z',
      updatedAt: '2026-11-15T10:00:00Z',
      paymentMethod: 'Cartão',
      installments: { current: 2, total: 6, perInstallment: 400 },
      source: 'chat',
    },
    {
      id: 't2',
      originalTxId: 't2',
      ownerUid: 'uid-b',
      ownerName: 'Ana',
      type: 'expense',
      title: 'Notebook',
      amount: 3600,
      categoryId: 'tecnologia',
      dateISO: '2026-11-14',
      createdAt: '2026-11-14T10:00:00Z',
      updatedAt: '2026-11-14T10:00:00Z',
      paymentMethod: 'Cartão',
      installments: { current: 1, total: 12, perInstallment: 300 },
      source: 'manual',
    },
    {
      id: 't3',
      originalTxId: 't3',
      ownerUid: 'uid-b',
      ownerName: 'Ana',
      type: 'income',
      title: 'Salário',
      amount: 5000,
      categoryId: 'salario',
      dateISO: '2026-11-05',
      createdAt: '2026-11-05T10:00:00Z',
      updatedAt: '2026-11-05T10:00:00Z',
      paymentMethod: 'Pix',
      source: 'recurring',
    },
  ];

  const goals: FamilyGoal[] = [
    {
      id: 'g1',
      originalGoalId: 'g1',
      ownerUid: 'uid-a',
      ownerName: 'Lucas',
      title: 'Reserva Casa',
      targetAmount: 10000,
      currentAmount: 2500,
      deadlineLabel: 'Dez/2027',
      accentColor: '#2CA622',
      updatedAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 'g2',
      originalGoalId: 'g2',
      ownerUid: 'uid-b',
      ownerName: 'Ana',
      title: 'Viagem',
      targetAmount: 5000,
      currentAmount: 1500,
      deadlineLabel: 'Jul/2027',
      accentColor: '#38BDF8',
      updatedAt: '2026-11-15T10:00:00Z',
    },
  ];

  const recs: FamilyRecurringItem[] = [
    {
      id: 'r1',
      originalRecurringId: 'r1',
      ownerUid: 'uid-a',
      ownerName: 'Lucas',
      type: 'expense',
      title: 'Aluguel',
      amount: 1500,
      categoryId: 'moradia',
      dayOfMonth: 5,
      paymentMethod: 'Pix',
      active: true,
      updatedAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 'r2',
      originalRecurringId: 'r2',
      ownerUid: 'uid-b',
      ownerName: 'Ana',
      type: 'income',
      title: 'Salário Fixo',
      amount: 5000,
      categoryId: 'salario',
      dayOfMonth: 5,
      paymentMethod: 'Pix',
      active: true,
      updatedAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 'r3',
      originalRecurringId: 'r3',
      ownerUid: 'uid-b',
      ownerName: 'Ana',
      type: 'expense',
      title: 'Streaming Pausado',
      amount: 50,
      categoryId: 'assinaturas',
      dayOfMonth: 10,
      paymentMethod: 'Cartão',
      active: false,
      updatedAt: '2026-11-15T10:00:00Z',
    },
  ];

  const combined = computeFamilyMetrics(members, txs, 'this_month', 'all', now, goals, recs);
  assert.equal(combined.totalGoalsCount, 2);
  assert.equal(combined.totalGoalsSaved, 4000);
  assert.equal(combined.totalGoalsTarget, 15000);
  assert.equal(combined.totalRecurringExpense, 1500);
  assert.equal(combined.totalRecurringIncome, 5000);
  assert.equal(combined.scopedGoals.length, 2);
  assert.equal(combined.scopedRecurringItems.length, 3);

  const anaOnly = computeFamilyMetrics(members, txs, 'this_month', 'uid-b', now, goals, recs);
  assert.equal(anaOnly.totalGoalsCount, 1);
  assert.equal(anaOnly.totalGoalsSaved, 1500);
  assert.equal(anaOnly.totalRecurringIncome, 5000);
  assert.equal(anaOnly.totalRecurringExpense, 0);

  const catAll = computeFamilyCategoryRows(txs, 'all');
  const techRow = catAll.find((c) => c.categoryId === 'tecnologia');
  assert.equal(techRow?.count, 2);
  assert.equal(techRow?.total, 6000);

  const instAll = computeFamilyInstallments(txs, 'all');
  assert.equal(instAll.count, 2);
  assert.equal(instAll.monthlyCommitment, 700);

  const instAna = computeFamilyInstallments(txs, 'uid-b');
  assert.equal(instAna.count, 1);
  assert.equal(instAna.monthlyCommitment, 300);

  const balanceReply = buildFamilyChatReply({
    rawText: 'qual nosso saldo?',
    queryScope: 'balance',
    selectedMemberUid: 'all',
    activeScopeName: 'Todos juntos',
    familyMetrics: combined,
    transactions: txs,
    now,
  });
  assert.equal(balanceReply.querySummary.items?.length, 2);
  assert.ok(balanceReply.text.includes('Todos juntos'));

  const goalsReply = buildFamilyChatReply({
    rawText: 'como estao as metas?',
    selectedMemberUid: 'all',
    activeScopeName: 'Todos juntos',
    familyMetrics: combined,
    transactions: txs,
    now,
  });
  assert.equal(goalsReply.querySummary.items?.length, 2);
});
