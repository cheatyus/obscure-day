import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AppStoreSnapshot,
  ChatMessage,
  GoalItem,
  PaymentMethodItem,
  RecurringItem,
  Transaction,
  UserPreferences,
} from '@/types/finance';

const STORAGE_KEY = 'obscure_day_store_v1';

export interface FinanceRepository {
  loadSnapshot(): Promise<AppStoreSnapshot>;
  saveSnapshot(snapshot: AppStoreSnapshot): Promise<void>;
  clearAll(): Promise<AppStoreSnapshot>;
}

export function createEmptySnapshot(darkMode = false): AppStoreSnapshot {
  const nowIso = new Date().toISOString();
  const chatMessages: ChatMessage[] = [
    {
      id: `msg-welcome-${Date.now()}`,
      role: 'assistant',
      text: 'Oi! Eu sou o assistente do Obscure Day. Pode mandar seus gastos ou receitas do jeito que você fala — ex: "comprei camiseta shoppe 200 reais". Se quiser, cole o link do produto junto (é opcional)!',
      createdAt: nowIso,
    },
  ];
  const familyChatMessages: ChatMessage[] = [
    {
      id: `msg-fam-welcome-${Date.now()}`,
      role: 'assistant',
      text: 'Oi! Aqui no Chat da Família vocês podem registrar gastos/receitas que já entram na conta conjunta, ou perguntar "qual nosso saldo?", "quanto gastamos hoje?" e "como estão as metas?".',
      createdAt: nowIso,
    },
  ];

  const recurringItems: RecurringItem[] = [];
  const goals: GoalItem[] = [];
  const paymentMethods: PaymentMethodItem[] = [
    { id: 'pm-1', name: 'Pix', kind: 'pix', active: true },
    { id: 'pm-2', name: 'Cartão de Crédito', kind: 'credit', closingDay: 10, active: true },
    { id: 'pm-3', name: 'Débito', kind: 'debit', active: true },
    { id: 'pm-4', name: 'Dinheiro', kind: 'cash', active: true },
  ];

  const preferences: UserPreferences = {
    userName: 'Você',
    monthlyLimit: 0,
    darkMode,
    seeded: true,
  };

  return {
    transactions: [] as Transaction[],
    chatMessages,
    familyChatMessages,
    recurringItems,
    goals,
    paymentMethods,
    preferences,
  };
}

class AsyncStorageFinanceRepository implements FinanceRepository {
  async loadSnapshot(): Promise<AppStoreSnapshot> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createEmptySnapshot();
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(raw) as Partial<AppStoreSnapshot>;
      const fallback = createEmptySnapshot();
      return {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        chatMessages:
          Array.isArray(parsed.chatMessages) && parsed.chatMessages.length > 0
            ? parsed.chatMessages
            : fallback.chatMessages,
        familyChatMessages:
          Array.isArray(parsed.familyChatMessages) && parsed.familyChatMessages.length > 0
            ? parsed.familyChatMessages
            : fallback.familyChatMessages,
        recurringItems: Array.isArray(parsed.recurringItems) ? parsed.recurringItems : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        paymentMethods:
          Array.isArray(parsed.paymentMethods) && parsed.paymentMethods.length > 0
            ? parsed.paymentMethods
            : fallback.paymentMethods,
        preferences: {
          ...fallback.preferences,
          ...(parsed.preferences ?? {}),
        },
        family: parsed.family ?? undefined,
      };
    } catch {
      return createEmptySnapshot();
    }
  }

  async saveSnapshot(snapshot: AppStoreSnapshot): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }

  async clearAll(): Promise<AppStoreSnapshot> {
    await AsyncStorage.removeItem(STORAGE_KEY);
    const fresh = createEmptySnapshot(false);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
}

export const financeRepository: FinanceRepository = new AsyncStorageFinanceRepository();
