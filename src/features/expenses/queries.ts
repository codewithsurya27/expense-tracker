import { db } from '@/src/db/client';
import { expenses, categories, Expense, Category, InsertExpense } from '@/src/db/schema';
import { eq, and, isNull, between, sql, desc, or, like, gte, lte } from 'drizzle-orm';
import * as Crypto from 'expo-crypto';
import { getMonthRange, getLocalDate } from '@/src/lib/dates';

export interface ExpenseWithCategory extends Expense {
  category: Category;
}

export interface CategorySpendSummary {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  totalMinor: number;
}

export interface MonthSpendSummary {
  month: string;
  totalMinor: number;
}

export interface ExpenseFilters {
  searchQuery?: string;
  categoryId?: string | null;
  paymentMethod?: string | null;
  startDate?: string;
  endDate?: string;
  minAmountMinor?: number;
  maxAmountMinor?: number;
}

/**
 * Fetch all non-deleted expenses for a specific month (YYYY-MM)
 */
export async function getExpensesForMonth(monthKey: string): Promise<ExpenseWithCategory[]> {
  const { start, end } = getMonthRange(monthKey);

  const rows = await db
    .select({
      expense: expenses,
      category: categories,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(
      and(
        isNull(expenses.deletedAt),
        between(expenses.localDate, start, end)
      )
    )
    .orderBy(desc(expenses.occurredAt));

  return rows.map((r) => ({
    ...r.expense,
    category: r.category,
  }));
}

/**
 * Sum total expenses (non-income) for a given month in minor units
 */
export async function getMonthTotal(monthKey: string): Promise<number> {
  const { start, end } = getMonthRange(monthKey);

  const result = await db
    .select({
      total: sql<number>`COALESCE(SUM(${expenses.amountMinor}), 0)`,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(
      and(
        isNull(expenses.deletedAt),
        eq(categories.type, 'expense'),
        between(expenses.localDate, start, end)
      )
    );

  return Number(result[0]?.total ?? 0);
}

/**
 * Breakdown of monthly spending grouped by category
 */
export async function getCategoryTotals(monthKey: string): Promise<CategorySpendSummary[]> {
  const { start, end } = getMonthRange(monthKey);

  const result = await db
    .select({
      categoryId: categories.id,
      name: categories.name,
      color: categories.color,
      icon: categories.icon,
      totalMinor: sql<number>`COALESCE(SUM(${expenses.amountMinor}), 0)`,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(
      and(
        isNull(expenses.deletedAt),
        eq(categories.type, 'expense'),
        between(expenses.localDate, start, end)
      )
    )
    .groupBy(categories.id)
    .orderBy(desc(sql`SUM(${expenses.amountMinor})`));

  return result.map((r) => ({
    categoryId: r.categoryId,
    name: r.name,
    color: r.color,
    icon: r.icon,
    totalMinor: Number(r.totalMinor),
  }));
}

/**
 * Totals for each of the last 6 months
 */
export async function getLast6MonthTotals(): Promise<MonthSpendSummary[]> {
  const result: MonthSpendSummary[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const target = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = target.getFullYear();
    const month = String(target.getMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${month}`;
    const totalMinor = await getMonthTotal(monthKey);
    result.push({ month: monthKey, totalMinor });
  }
  return result;
}

/**
 * Top expenses for a given month
 */
export async function getTopExpenses(
  monthKey: string,
  limit: number = 5
): Promise<ExpenseWithCategory[]> {
  const { start, end } = getMonthRange(monthKey);

  const rows = await db
    .select({
      expense: expenses,
      category: categories,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(
      and(
        isNull(expenses.deletedAt),
        eq(categories.type, 'expense'),
        between(expenses.localDate, start, end)
      )
    )
    .orderBy(desc(expenses.amountMinor))
    .limit(limit);

  return rows.map((r) => ({
    ...r.expense,
    category: r.category,
  }));
}

/**
 * Get single expense by ID
 */
export async function getExpenseById(id: string): Promise<ExpenseWithCategory | null> {
  const rows = await db
    .select({
      expense: expenses,
      category: categories,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(eq(expenses.id, id));

  if (!rows.length) return null;
  return {
    ...rows[0].expense,
    category: rows[0].category,
  };
}

/**
 * Create an expense entry
 */
export async function createExpense(
  data: Omit<InsertExpense, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>
): Promise<Expense> {
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  const newRow: InsertExpense = {
    ...data,
    id,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.insert(expenses).values(newRow);
  const created = await getExpenseById(id);
  return created!;
}

/**
 * Update an existing expense
 */
export async function updateExpense(
  id: string,
  data: Partial<Omit<InsertExpense, 'id' | 'createdAt'>>
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(expenses)
    .set({
      ...data,
      updatedAt: now,
    })
    .where(eq(expenses.id, id));
}

/**
 * Soft delete an expense
 */
export async function softDeleteExpense(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.update(expenses).set({ deletedAt: now }).where(eq(expenses.id, id));
}

/**
 * Restore a soft-deleted expense
 */
export async function restoreExpense(id: string): Promise<void> {
  await db.update(expenses).set({ deletedAt: null }).where(eq(expenses.id, id));
}

/**
 * Search and filter expenses
 */
export async function searchExpenses(filters: ExpenseFilters): Promise<ExpenseWithCategory[]> {
  const conditions = [isNull(expenses.deletedAt)];

  if (filters.categoryId) {
    conditions.push(eq(expenses.categoryId, filters.categoryId));
  }
  if (filters.paymentMethod) {
    conditions.push(
      eq(
        expenses.paymentMethod,
        filters.paymentMethod as 'cash' | 'card' | 'upi' | 'bank' | 'other'
      )
    );
  }
  if (filters.startDate && filters.endDate) {
    conditions.push(between(expenses.localDate, filters.startDate, filters.endDate));
  }
  if (filters.minAmountMinor !== undefined) {
    conditions.push(gte(expenses.amountMinor, filters.minAmountMinor));
  }
  if (filters.maxAmountMinor !== undefined) {
    conditions.push(lte(expenses.amountMinor, filters.maxAmountMinor));
  }
  if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
    const q = `%${filters.searchQuery.trim()}%`;
    conditions.push(like(expenses.note, q));
  }

  const rows = await db
    .select({
      expense: expenses,
      category: categories,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(desc(expenses.occurredAt));

  return rows.map((r) => ({
    ...r.expense,
    category: r.category,
  }));
}

export interface MonthSummary {
  incomeMinor: number;
  expenseMinor: number;
  balanceMinor: number;
  savingsRate: number; // percentage of income kept (can be negative)
}

/**
 * Income, spending, balance and savings rate for a month, in one SQL pass.
 */
export async function getMonthSummary(monthKey: string): Promise<MonthSummary> {
  const { start, end } = getMonthRange(monthKey);

  const rows = await db
    .select({
      type: categories.type,
      total: sql<number>`COALESCE(SUM(${expenses.amountMinor}), 0)`,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(and(isNull(expenses.deletedAt), between(expenses.localDate, start, end)))
    .groupBy(categories.type);

  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const r of rows) {
    if (r.type === 'income') incomeMinor = Number(r.total);
    else expenseMinor = Number(r.total);
  }

  const balanceMinor = incomeMinor - expenseMinor;
  const savingsRate = incomeMinor > 0 ? Math.round((balanceMinor / incomeMinor) * 100) : 0;

  return { incomeMinor, expenseMinor, balanceMinor, savingsRate };
}
