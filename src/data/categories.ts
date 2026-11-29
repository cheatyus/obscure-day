import type { CategoryId, TransactionType } from '@/types/finance';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  color: string;
  type: TransactionType | 'both';
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  educacao: { id: 'educacao', label: 'Educação', color: '#6D4AFF', type: 'expense' },
  tecnologia: { id: 'tecnologia', label: 'Tecnologia', color: '#6B7280', type: 'expense' },
  outros: { id: 'outros', label: 'Outros', color: '#142617', type: 'both' },
  saude: { id: 'saude', label: 'Saúde', color: '#0284C7', type: 'expense' },
  alimentacao: { id: 'alimentacao', label: 'Alimentação', color: '#EA580C', type: 'expense' },
  vestuario: { id: 'vestuario', label: 'Vestuário', color: '#DB2777', type: 'expense' },
  transporte: { id: 'transporte', label: 'Transporte', color: '#475569', type: 'expense' },
  moradia: { id: 'moradia', label: 'Moradia', color: '#0D9488', type: 'expense' },
  lazer: { id: 'lazer', label: 'Lazer', color: '#D97706', type: 'expense' },
  assinaturas: { id: 'assinaturas', label: 'Assinaturas', color: '#4F46E5', type: 'expense' },
  salario: { id: 'salario', label: 'Salário', color: '#1E8A1C', type: 'income' },
  freela: { id: 'freela', label: 'Freela & Extras', color: '#059669', type: 'income' },
  investimentos: { id: 'investimentos', label: 'Investimentos', color: '#0284C7', type: 'income' },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORIES);

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORIES[id] ?? CATEGORIES.outros;
}
