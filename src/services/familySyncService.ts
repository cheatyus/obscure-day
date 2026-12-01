import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AppStoreSnapshot,
  FamilyGoal,
  FamilyInvitePreview,
  FamilyLocalMembership,
  FamilyMember,
  FamilyRecurringItem,
  FamilyTransaction,
  GoalItem,
  InstallmentInfo,
  RecurringItem,
  Transaction,
} from '@/types/finance';
import { sanitizeExternalUrl, toLocalDateISO } from '@/utils/formatters';
import { generateInviteCode, isValidInviteCode } from '@/services/familyInviteLink';
import { ensureSignedInUid, getFirestoreDb } from '@/services/firebaseClient';

const MEMBER_COLORS = ['#2CA622', '#38BDF8', '#A855F7', '#F59E0B', '#EC4899', '#14B8A6'];
const MAX_BATCH_WRITES = 400;

function pickMemberColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return MEMBER_COLORS[hash % MEMBER_COLORS.length];
}

function clampStr(val: string | undefined, fallback: string, maxLen: number): string {
  const clean = (val ?? '').trim();
  const base = clean || fallback;
  return base.slice(0, maxLen);
}

function clampIso(val?: string): string {
  const iso = (val ?? '').trim() || new Date().toISOString();
  return iso.slice(0, 40);
}

function clampDateISO(val?: string): string {
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  return toLocalDateISO();
}

function clampNum(val: number | undefined, minVal: number, maxVal: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return minVal;
  return Math.min(maxVal, Math.max(minVal, val));
}

function buildMemberStats(
  uid: string,
  role: 'owner' | 'member',
  inviteCodeUsed: string,
  joinedAt: string,
  accentColor: string,
  snapshot: AppStoreSnapshot,
): FamilyMember {
  const goalsCount = Math.min(500, snapshot.goals.length);
  const goalsTotalSaved = clampNum(
    snapshot.goals.reduce((s, g) => s + Math.max(0, g.currentAmount || 0), 0),
    0,
    1000000000,
  );
  const goalsTotalTarget = clampNum(
    snapshot.goals.reduce((s, g) => s + Math.max(0, g.targetAmount || 0), 0),
    0,
    1000000000,
  );
  const recurringExpenseTotal = clampNum(
    snapshot.recurringItems
      .filter((r) => r.active && r.type === 'expense')
      .reduce((s, r) => s + Math.max(0, r.amount || 0), 0),
    0,
    1000000000,
  );
  const recurringIncomeTotal = clampNum(
    snapshot.recurringItems
      .filter((r) => r.active && r.type === 'income')
      .reduce((s, r) => s + Math.max(0, r.amount || 0), 0),
    0,
    1000000000,
  );

  return {
    uid,
    name: clampStr(snapshot.preferences.userName, 'Você', 40),
    role,
    inviteCodeUsed,
    joinedAt: clampIso(joinedAt),
    syncedAt: clampIso(new Date().toISOString()),
    monthlyLimit: clampNum(snapshot.preferences.monthlyLimit, 0, 1000000000),
    accentColor: clampStr(accentColor, '#2CA622', 20),
    goalsCount,
    goalsTotalSaved,
    goalsTotalTarget,
    recurringExpenseTotal,
    recurringIncomeTotal,
  };
}

interface FirestoreTransactionDoc {
  id: string;
  originalTxId: string;
  ownerUid: string;
  ownerName: string;
  type: 'income' | 'expense';
  title: string;
  merchant: string | null;
  amount: number;
  categoryId: string;
  dateISO: string;
  createdAt: string;
  updatedAt: string;
  paymentMethod: string;
  installments: InstallmentInfo | null;
  productUrl: string | null;
  notes: string | null;
  source: 'chat' | 'manual' | 'recurring';
}

export function buildFamilyTxDocId(ownerUid: string, originalTxId: string): string {
  const safeOriginal = originalTxId.replace(/\//g, '_').slice(0, 120) || 'tx';
  return `${ownerUid}__${safeOriginal}`.slice(0, 160);
}

export function buildFamilyGoalDocId(ownerUid: string, originalGoalId: string): string {
  const safeOriginal = originalGoalId.replace(/\//g, '_').slice(0, 120) || 'goal';
  return `${ownerUid}__${safeOriginal}`.slice(0, 160);
}

export function buildFamilyRecurringDocId(ownerUid: string, originalRecurringId: string): string {
  const safeOriginal = originalRecurringId.replace(/\//g, '_').slice(0, 120) || 'rec';
  return `${ownerUid}__${safeOriginal}`.slice(0, 160);
}

interface FirestoreGoalDoc {
  id: string;
  originalGoalId: string;
  ownerUid: string;
  ownerName: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadlineLabel: string;
  accentColor: string;
  updatedAt: string;
}

interface FirestoreRecurringDoc {
  id: string;
  originalRecurringId: string;
  ownerUid: string;
  ownerName: string;
  type: 'income' | 'expense';
  title: string;
  amount: number;
  categoryId: string;
  dayOfMonth: number;
  paymentMethod: string;
  active: boolean;
  updatedAt: string;
}

function toFirestoreGoal(
  ownerUid: string,
  ownerName: string,
  goal: GoalItem,
): FirestoreGoalDoc | null {
  if (!Number.isFinite(goal.targetAmount) || goal.targetAmount <= 0) return null;
  const originalGoalId = goal.id.replace(/\//g, '_').slice(0, 120);
  if (!originalGoalId) return null;

  return {
    id: buildFamilyGoalDocId(ownerUid, originalGoalId),
    originalGoalId,
    ownerUid,
    ownerName: clampStr(ownerName, 'Membro', 40),
    title: clampStr(goal.title, 'Meta', 140),
    targetAmount: clampNum(goal.targetAmount, 0.01, 1000000000),
    currentAmount: clampNum(goal.currentAmount, 0, 1000000000),
    deadlineLabel: clampStr(goal.deadlineLabel, 'Sem prazo', 60),
    accentColor: clampStr(goal.accentColor, '#2CA622', 20),
    updatedAt: clampIso(new Date().toISOString()),
  };
}

function fromFirestoreGoal(raw: FirestoreGoalDoc): FamilyGoal {
  return {
    id: raw.originalGoalId || raw.id,
    originalGoalId: raw.originalGoalId || raw.id,
    ownerUid: raw.ownerUid,
    ownerName: raw.ownerName || 'Membro',
    title: raw.title,
    targetAmount: raw.targetAmount,
    currentAmount: raw.currentAmount,
    deadlineLabel: raw.deadlineLabel || 'Sem prazo',
    accentColor: raw.accentColor || '#2CA622',
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function toFirestoreRecurring(
  ownerUid: string,
  ownerName: string,
  item: RecurringItem,
): FirestoreRecurringDoc | null {
  if (!Number.isFinite(item.amount) || item.amount <= 0) return null;
  const originalRecurringId = item.id.replace(/\//g, '_').slice(0, 120);
  if (!originalRecurringId) return null;

  return {
    id: buildFamilyRecurringDocId(ownerUid, originalRecurringId),
    originalRecurringId,
    ownerUid,
    ownerName: clampStr(ownerName, 'Membro', 40),
    type: item.type === 'income' ? 'income' : 'expense',
    title: clampStr(item.title, 'Fixo', 140),
    amount: clampNum(item.amount, 0.01, 1000000000),
    categoryId: clampStr(item.categoryId, 'outros', 40),
    dayOfMonth: Math.round(clampNum(item.dayOfMonth, 1, 31)),
    paymentMethod: clampStr(item.paymentMethod, 'Pix', 40),
    active: Boolean(item.active),
    updatedAt: clampIso(new Date().toISOString()),
  };
}

function fromFirestoreRecurring(raw: FirestoreRecurringDoc): FamilyRecurringItem {
  return {
    id: raw.originalRecurringId || raw.id,
    originalRecurringId: raw.originalRecurringId || raw.id,
    ownerUid: raw.ownerUid,
    ownerName: raw.ownerName || 'Membro',
    type: raw.type === 'income' ? 'income' : 'expense',
    title: raw.title,
    amount: raw.amount,
    categoryId: (raw.categoryId || 'outros') as RecurringItem['categoryId'],
    dayOfMonth: raw.dayOfMonth || 1,
    paymentMethod: raw.paymentMethod || 'Pix',
    active: Boolean(raw.active),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function toFirestoreTransaction(
  ownerUid: string,
  ownerName: string,
  tx: Transaction,
): FirestoreTransactionDoc | null {
  if (!Number.isFinite(tx.amount) || tx.amount <= 0) return null;
  const originalTxId = tx.id.replace(/\//g, '_').slice(0, 120);
  if (!originalTxId) return null;

  const docId = buildFamilyTxDocId(ownerUid, originalTxId);
  const safeUrl = sanitizeExternalUrl(tx.productUrl);
  const inst =
    tx.installments &&
    tx.installments.current > 0 &&
    tx.installments.total > 0 &&
    tx.installments.perInstallment > 0
      ? {
          current: clampNum(tx.installments.current, 1, 1000000000),
          total: clampNum(tx.installments.total, 1, 1000000000),
          perInstallment: clampNum(tx.installments.perInstallment, 0.01, 1000000000),
        }
      : null;

  return {
    id: docId,
    originalTxId,
    ownerUid,
    ownerName: clampStr(ownerName, 'Membro', 40),
    type: tx.type === 'income' ? 'income' : 'expense',
    title: clampStr(tx.title, 'Lançamento', 140),
    merchant: tx.merchant ? clampStr(tx.merchant, '', 80) : null,
    amount: clampNum(tx.amount, 0.01, 1000000000),
    categoryId: clampStr(tx.categoryId, 'outros', 40),
    dateISO: clampDateISO(tx.dateISO),
    createdAt: clampIso(tx.createdAt),
    updatedAt: clampIso(new Date().toISOString()),
    paymentMethod: clampStr(tx.paymentMethod, 'Pix', 40),
    installments: inst,
    productUrl: safeUrl ? safeUrl.slice(0, 500) : null,
    notes: tx.notes ? clampStr(tx.notes, '', 500) : null,
    source: tx.source === 'chat' || tx.source === 'recurring' ? tx.source : 'manual',
  };
}

function fromFirestoreTransaction(raw: FirestoreTransactionDoc): FamilyTransaction {
  return {
    id: raw.originalTxId || raw.id,
    originalTxId: raw.originalTxId || raw.id,
    ownerUid: raw.ownerUid,
    ownerName: raw.ownerName || 'Membro',
    type: raw.type === 'income' ? 'income' : 'expense',
    title: raw.title,
    merchant: raw.merchant ?? undefined,
    amount: raw.amount,
    categoryId: (raw.categoryId || 'outros') as Transaction['categoryId'],
    dateISO: raw.dateISO,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt || raw.createdAt,
    paymentMethod: raw.paymentMethod || 'Pix',
    installments: raw.installments ?? undefined,
    productUrl: sanitizeExternalUrl(raw.productUrl ?? undefined),
    notes: raw.notes ?? undefined,
    source: raw.source || 'manual',
  };
}

async function writeDocsInBatches<T extends { id: string }>(
  familyId: string,
  subcollection: 'transactions' | 'goals' | 'recurringItems',
  docs: T[],
): Promise<void> {
  if (docs.length === 0) return;
  const db = getFirestoreDb();
  for (let i = 0; i < docs.length; i += MAX_BATCH_WRITES) {
    const chunk = docs.slice(i, i + MAX_BATCH_WRITES);
    const batch = writeBatch(db);
    for (const payload of chunk) {
      batch.set(doc(db, 'families', familyId, subcollection, payload.id), payload);
    }
    await batch.commit();
  }
}

async function pruneStaleOwnedDocs(
  familyId: string,
  subcollection: 'transactions' | 'goals' | 'recurringItems',
  ownerUid: string,
  keepDocIds: Set<string> | null,
): Promise<void> {
  const db = getFirestoreDb();
  const col = collection(db, 'families', familyId, subcollection);
  const ownedSnap = await getDocs(query(col, where('ownerUid', '==', ownerUid)));
  const staleRefs = keepDocIds
    ? ownedSnap.docs.filter((d) => !keepDocIds.has(d.id)).map((d) => d.ref)
    : ownedSnap.docs.map((d) => d.ref);

  for (let i = 0; i < staleRefs.length; i += MAX_BATCH_WRITES) {
    const batch = writeBatch(db);
    for (const ref of staleRefs.slice(i, i + MAX_BATCH_WRITES)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

async function uploadSnapshotCollections(
  familyId: string,
  ownerUid: string,
  ownerName: string,
  snapshot: AppStoreSnapshot,
): Promise<void> {
  const txDocs = snapshot.transactions
    .map((tx) => toFirestoreTransaction(ownerUid, ownerName, tx))
    .filter((d): d is FirestoreTransactionDoc => d !== null);
  const goalDocs = snapshot.goals
    .map((g) => toFirestoreGoal(ownerUid, ownerName, g))
    .filter((d): d is FirestoreGoalDoc => d !== null);
  const recurringDocs = snapshot.recurringItems
    .map((r) => toFirestoreRecurring(ownerUid, ownerName, r))
    .filter((d): d is FirestoreRecurringDoc => d !== null);

  await Promise.all([
    writeDocsInBatches(familyId, 'transactions', txDocs),
    writeDocsInBatches(familyId, 'goals', goalDocs),
    writeDocsInBatches(familyId, 'recurringItems', recurringDocs),
  ]);
}

export async function createFamilyInCloud(params: {
  familyName: string;
  memberName: string;
  snapshot: AppStoreSnapshot;
}): Promise<{ membership: FamilyLocalMembership; uid: string }> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  const familyId = `fam_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const inviteCode = generateInviteCode(16);
  const cleanFamilyName = clampStr(params.familyName, 'Nossa Família', 60);
  const cleanMemberName = clampStr(params.memberName, 'Você', 40);

  const syncedSnapshot: AppStoreSnapshot = {
    ...params.snapshot,
    preferences: { ...params.snapshot.preferences, userName: cleanMemberName },
  };

  // Batch 1 satisfies firestore.rules getAfter/existsAfter checks on family + invite + owner member
  const batch = writeBatch(db);
  batch.set(doc(db, 'families', familyId), {
    id: familyId,
    name: cleanFamilyName,
    createdByUid: uid,
    inviteCode,
    createdAt: now,
    updatedAt: now,
  });
  batch.set(doc(db, 'invites', inviteCode), {
    code: inviteCode,
    familyId,
    familyName: cleanFamilyName,
    inviterName: cleanMemberName,
    createdByUid: uid,
    createdAt: now,
    active: true,
  });
  batch.set(
    doc(db, 'families', familyId, 'members', uid),
    buildMemberStats(uid, 'owner', inviteCode, now, '#2CA622', syncedSnapshot),
  );
  await batch.commit();

  // Batch 2 pushes existing personal transactions, goals, and fixos after membership exists
  await uploadSnapshotCollections(familyId, uid, cleanMemberName, params.snapshot);

  return {
    uid,
    membership: {
      familyId,
      familyName: cleanFamilyName,
      inviteCode,
      role: 'owner',
      joinedAt: now,
    },
  };
}

export async function fetchInvitePreview(inviteCode: string): Promise<FamilyInvitePreview | null> {
  if (!isValidInviteCode(inviteCode)) return null;
  await ensureSignedInUid();
  const db = getFirestoreDb();
  const snap = await getDoc(doc(db, 'invites', inviteCode.trim()));
  if (!snap.exists()) return null;
  const data = snap.data() as FamilyInvitePreview;
  if (!data.active) return null;
  return data;
}

export async function joinFamilyByInvite(params: {
  inviteCode: string;
  memberName: string;
  snapshot: AppStoreSnapshot;
}): Promise<{ membership: FamilyLocalMembership; uid: string }> {
  const cleanCode = params.inviteCode.trim();
  if (!isValidInviteCode(cleanCode)) {
    throw new Error('Código de convite inválido.');
  }

  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const inviteSnap = await getDoc(doc(db, 'invites', cleanCode));
  if (!inviteSnap.exists()) {
    throw new Error('Convite não encontrado ou expirado.');
  }
  const invite = inviteSnap.data() as FamilyInvitePreview;
  if (!invite.active) {
    throw new Error('Este link de convite foi desativado.');
  }

  const now = new Date().toISOString();
  const cleanMemberName = clampStr(params.memberName, 'Membro', 40);
  const syncedSnapshot: AppStoreSnapshot = {
    ...params.snapshot,
    preferences: { ...params.snapshot.preferences, userName: cleanMemberName },
  };

  const memberRef = doc(db, 'families', invite.familyId, 'members', uid);
  const existingMember = await getDoc(memberRef);

  if (existingMember.exists()) {
    const prev = existingMember.data() as FamilyMember;
    const stats = buildMemberStats(
      uid,
      prev.role,
      prev.inviteCodeUsed,
      prev.joinedAt,
      prev.accentColor || pickMemberColor(uid),
      syncedSnapshot,
    );
    await updateDoc(memberRef, {
      name: stats.name,
      syncedAt: stats.syncedAt,
      monthlyLimit: stats.monthlyLimit,
      accentColor: stats.accentColor,
      goalsCount: stats.goalsCount,
      goalsTotalSaved: stats.goalsTotalSaved,
      goalsTotalTarget: stats.goalsTotalTarget,
      recurringExpenseTotal: stats.recurringExpenseTotal,
      recurringIncomeTotal: stats.recurringIncomeTotal,
    });
    await uploadSnapshotCollections(invite.familyId, uid, cleanMemberName, params.snapshot);
    return {
      uid,
      membership: {
        familyId: invite.familyId,
        familyName: invite.familyName,
        inviteCode: cleanCode,
        role: prev.role,
        joinedAt: prev.joinedAt,
      },
    };
  }

  await setDoc(
    memberRef,
    buildMemberStats(
      uid,
      'member',
      cleanCode,
      now,
      pickMemberColor(uid),
      syncedSnapshot,
    ),
  );

  await uploadSnapshotCollections(invite.familyId, uid, cleanMemberName, params.snapshot);

  return {
    uid,
    membership: {
      familyId: invite.familyId,
      familyName: invite.familyName,
      inviteCode: cleanCode,
      role: 'member',
      joinedAt: now,
    },
  };
}

export async function syncMemberAndTransactions(
  membership: FamilyLocalMembership,
  snapshot: AppStoreSnapshot,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const memberRef = doc(db, 'families', membership.familyId, 'members', uid);
  const existingSnap = await getDoc(memberRef);

  if (!existingSnap.exists()) {
    const color = membership.role === 'owner' ? '#2CA622' : pickMemberColor(uid);
    await setDoc(
      memberRef,
      buildMemberStats(
        uid,
        membership.role,
        membership.inviteCode,
        membership.joinedAt,
        color,
        snapshot,
      ),
    );
  } else {
    const prev = existingSnap.data() as FamilyMember;
    const stats = buildMemberStats(
      uid,
      prev.role,
      prev.inviteCodeUsed,
      prev.joinedAt,
      prev.accentColor,
      snapshot,
    );
    await updateDoc(memberRef, {
      name: stats.name,
      syncedAt: stats.syncedAt,
      monthlyLimit: stats.monthlyLimit,
      accentColor: stats.accentColor,
      goalsCount: stats.goalsCount,
      goalsTotalSaved: stats.goalsTotalSaved,
      goalsTotalTarget: stats.goalsTotalTarget,
      recurringExpenseTotal: stats.recurringExpenseTotal,
      recurringIncomeTotal: stats.recurringIncomeTotal,
    });
  }

  // Upsert all current local transactions, goals, and fixos and prune deleted ones
  const ownerName = clampStr(snapshot.preferences.userName, 'Você', 40);
  const localTxIds = new Set(snapshot.transactions.map((tx) => buildFamilyTxDocId(uid, tx.id)));
  const localGoalIds = new Set(snapshot.goals.map((g) => buildFamilyGoalDocId(uid, g.id)));
  const localRecIds = new Set(
    snapshot.recurringItems.map((r) => buildFamilyRecurringDocId(uid, r.id)),
  );

  await Promise.all([
    pruneStaleOwnedDocs(membership.familyId, 'transactions', uid, localTxIds),
    pruneStaleOwnedDocs(membership.familyId, 'goals', uid, localGoalIds),
    pruneStaleOwnedDocs(membership.familyId, 'recurringItems', uid, localRecIds),
  ]);

  await uploadSnapshotCollections(membership.familyId, uid, ownerName, snapshot);
}

export async function syncMemberSummaryOnly(
  membership: FamilyLocalMembership,
  snapshot: AppStoreSnapshot,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const memberRef = doc(db, 'families', membership.familyId, 'members', uid);
  const existing = await getDoc(memberRef);
  if (!existing.exists()) return;

  const prev = existing.data() as FamilyMember;
  const stats = buildMemberStats(
    uid,
    prev.role,
    prev.inviteCodeUsed,
    prev.joinedAt,
    prev.accentColor,
    snapshot,
  );
  await updateDoc(memberRef, {
    name: stats.name,
    syncedAt: stats.syncedAt,
    monthlyLimit: stats.monthlyLimit,
    goalsCount: stats.goalsCount,
    goalsTotalSaved: stats.goalsTotalSaved,
    goalsTotalTarget: stats.goalsTotalTarget,
    recurringExpenseTotal: stats.recurringExpenseTotal,
    recurringIncomeTotal: stats.recurringIncomeTotal,
  });
}

export async function upsertSyncedTransaction(
  familyId: string,
  ownerName: string,
  tx: Transaction,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const payload = toFirestoreTransaction(uid, ownerName, tx);
  if (!payload) return;
  const db = getFirestoreDb();
  await setDoc(doc(db, 'families', familyId, 'transactions', payload.id), payload);
}

export async function deleteSyncedTransactionByLocalId(
  familyId: string,
  localTxId: string,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const docId = buildFamilyTxDocId(uid, localTxId);
  await deleteDoc(doc(db, 'families', familyId, 'transactions', docId));
}

export async function upsertSyncedGoal(
  familyId: string,
  ownerName: string,
  goal: GoalItem,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const payload = toFirestoreGoal(uid, ownerName, goal);
  if (!payload) return;
  const db = getFirestoreDb();
  await setDoc(doc(db, 'families', familyId, 'goals', payload.id), payload);
}

export async function deleteSyncedGoalByLocalId(
  familyId: string,
  localGoalId: string,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const docId = buildFamilyGoalDocId(uid, localGoalId);
  await deleteDoc(doc(db, 'families', familyId, 'goals', docId));
}

export async function upsertSyncedRecurringItem(
  familyId: string,
  ownerName: string,
  item: RecurringItem,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const payload = toFirestoreRecurring(uid, ownerName, item);
  if (!payload) return;
  const db = getFirestoreDb();
  await setDoc(doc(db, 'families', familyId, 'recurringItems', payload.id), payload);
}

export async function deleteSyncedRecurringByLocalId(
  familyId: string,
  localRecurringId: string,
): Promise<void> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const docId = buildFamilyRecurringDocId(uid, localRecurringId);
  await deleteDoc(doc(db, 'families', familyId, 'recurringItems', docId));
}

export async function regenerateFamilyInviteInCloud(
  membership: FamilyLocalMembership,
  inviterName: string,
): Promise<string> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();
  const newCode = generateInviteCode(16);
  const now = new Date().toISOString();

  const batch = writeBatch(db);
  batch.set(doc(db, 'invites', newCode), {
    code: newCode,
    familyId: membership.familyId,
    familyName: clampStr(membership.familyName, 'Nossa Família', 60),
    inviterName: clampStr(inviterName, 'Você', 40),
    createdByUid: uid,
    createdAt: now,
    active: true,
  });
  batch.update(doc(db, 'families', membership.familyId), {
    inviteCode: newCode,
    updatedAt: now,
  });
  if (isValidInviteCode(membership.inviteCode)) {
    batch.update(doc(db, 'invites', membership.inviteCode), {
      active: false,
    });
  }
  await batch.commit();
  return newCode;
}

export async function leaveFamilyInCloud(familyId: string): Promise<void> {
  const uid = await ensureSignedInUid();
  const db = getFirestoreDb();

  // Delete own synced collections while still an active member
  await Promise.all([
    pruneStaleOwnedDocs(familyId, 'transactions', uid, null),
    pruneStaleOwnedDocs(familyId, 'goals', uid, null),
    pruneStaleOwnedDocs(familyId, 'recurringItems', uid, null),
  ]);

  await deleteDoc(doc(db, 'families', familyId, 'members', uid));
}

export function subscribeToFamily(
  familyId: string,
  callbacks: {
    onMembers: (members: FamilyMember[]) => void;
    onTransactions: (transactions: FamilyTransaction[]) => void;
    onGoals: (goals: FamilyGoal[]) => void;
    onRecurringItems: (items: FamilyRecurringItem[]) => void;
    onError: (err: Error) => void;
  },
): () => void {
  const db = getFirestoreDb();

  const unsubMembers = onSnapshot(
    collection(db, 'families', familyId, 'members'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as FamilyMember);
      callbacks.onMembers(list);
    },
    (err) => callbacks.onError(err),
  );

  const unsubTxs = onSnapshot(
    collection(db, 'families', familyId, 'transactions'),
    (snap) => {
      const list = snap.docs.map((d) =>
        fromFirestoreTransaction(d.data() as FirestoreTransactionDoc),
      );
      callbacks.onTransactions(list);
    },
    (err) => callbacks.onError(err),
  );

  const unsubGoals = onSnapshot(
    collection(db, 'families', familyId, 'goals'),
    (snap) => {
      const list = snap.docs.map((d) => fromFirestoreGoal(d.data() as FirestoreGoalDoc));
      callbacks.onGoals(list);
    },
    (err) => callbacks.onError(err),
  );

  const unsubRecurring = onSnapshot(
    collection(db, 'families', familyId, 'recurringItems'),
    (snap) => {
      const list = snap.docs.map((d) =>
        fromFirestoreRecurring(d.data() as FirestoreRecurringDoc),
      );
      callbacks.onRecurringItems(list);
    },
    (err) => callbacks.onError(err),
  );

  return () => {
    unsubMembers();
    unsubTxs();
    unsubGoals();
    unsubRecurring();
  };
}
