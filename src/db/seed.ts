import * as Crypto from 'expo-crypto';
import { uuidV5 } from '@/src/lib/ids';
import { db } from './client';
import { categories } from './schema';
import { count } from 'drizzle-orm';

export interface DefaultCategoryDef {
  name: string;
  icon: string;
  color: string;
  type: 'expense' | 'income';
  sortOrder: number;
}

export const DEFAULT_CATEGORIES: DefaultCategoryDef[] = [
  // Expenses
  { name: 'Food & Dining', icon: 'restaurant', color: '#EF4444', type: 'expense', sortOrder: 1 },
  { name: 'Groceries', icon: 'basket', color: '#F97316', type: 'expense', sortOrder: 2 },
  { name: 'Transport', icon: 'car', color: '#FBBF24', type: 'expense', sortOrder: 3 },
  { name: 'Housing & Rent', icon: 'home', color: '#10B981', type: 'expense', sortOrder: 4 },
  { name: 'Bills & Utilities', icon: 'flash', color: '#06B6D4', type: 'expense', sortOrder: 5 },
  { name: 'Shopping', icon: 'bag-handle', color: '#6366F1', type: 'expense', sortOrder: 6 },
  { name: 'Health & Medical', icon: 'medkit', color: '#EC4899', type: 'expense', sortOrder: 7 },
  { name: 'Entertainment', icon: 'game-controller', color: '#8B5CF6', type: 'expense', sortOrder: 8 },
  { name: 'Travel', icon: 'airplane', color: '#14B8A6', type: 'expense', sortOrder: 9 },
  { name: 'Other', icon: 'ellipsis-horizontal-circle', color: '#6B7280', type: 'expense', sortOrder: 10 },
  // Income
  { name: 'Salary', icon: 'cash', color: '#10B981', type: 'income', sortOrder: 11 },
  { name: 'Freelance', icon: 'laptop', color: '#3B82F6', type: 'income', sortOrder: 12 },
  { name: 'Investments', icon: 'trending-up', color: '#8B5CF6', type: 'income', sortOrder: 13 },
  { name: 'Other Income', icon: 'wallet', color: '#14B8A6', type: 'income', sortOrder: 14 },
];

export async function seedCategoriesIfEmpty(): Promise<void> {
  const result = await db.select({ value: count() }).from(categories);
  const currentCount = result[0]?.value ?? 0;

  if (currentCount === 0) {
    const now = new Date().toISOString();
    for (const cat of DEFAULT_CATEGORIES) {
      await db.insert(categories).values({
        id: uuidV5(`category:${cat.name}`),
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        type: cat.type,
        sortOrder: cat.sortOrder,
        isArchived: false,
        createdAt: now,
      });
    }
  }
}
