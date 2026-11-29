export type TransactionType = 'income' | 'expense';

export type CategoryId =
  | 'educacao'
  | 'tecnologia'
  | 'outros'
  | 'saude'
  | 'alimentacao'
  | 'vestuario'
  | 'transporte'
  | 'moradia'
  | 'lazer'
  | 'assinaturas'
  | 'salario'
  | 'freela'
  | 'investimentos';

export type PeriodFilter = 'this_month' | 'last_month' | 'last_3_months' | 'all';

export interface InstallmentInfo {
  current: number;
  total: number;
  perInstallment: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  merchant?: string;
  amount: number;
  categoryId: CategoryId;
  dateISO: string; // YYYY-MM-DD local date
  createdAt: string;
  paymentMethod: string;
  installments?: InstallmentInfo;
  productUrl?: string;
  notes?: string;
  source: 'chat' | 'manual' | 'recurring';
  rawMessage?: string;
}

export interface ParsedTransactionDraft {
  type: TransactionType;
  title: string;
  merchant?: string;
  amount?: number;
  categoryId: CategoryId;
  dateISO: string;
  paymentMethod: string;
  installments?: InstallmentInfo;
  productUrl?: string;
  rawMessage: string;
}

export interface ChatQuerySummary {
  title: string;
  value: string;
  subtitle: string;
  items?: Array<{ label: string; amount: string; productUrl?: string }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  transactionId?: string;
  pendingDraft?: ParsedTransactionDraft;
  querySummary?: ChatQuerySummary;
}

export interface RecurringItem {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  categoryId: CategoryId;
  dayOfMonth: number;
  paymentMethod: string;
  active: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadlineLabel: string;
  accentColor: string;
}

export interface PaymentMethodItem {
  id: string;
  name: string;
  kind: 'pix' | 'credit' | 'debit' | 'cash';
  closingDay?: number;
  active: boolean;
}

export interface UserPreferences {
  userName: string;
  monthlyLimit: number;
  darkMode: boolean;
  seeded: boolean;
}

export interface AppStoreSnapshot {
  transactions: Transaction[];
  chatMessages: ChatMessage[];
  recurringItems: RecurringItem[];
  goals: GoalItem[];
  paymentMethods: PaymentMethodItem[];
  preferences: UserPreferences;
}
