import { db } from '@/src/db/client';
import { budgets, categories, expenses, Budget, InsertBudget } from '@/src/db/schema';
import { eq, and, isNull, between, sql } from 'drizzle-orm';
import * as Crypto from 'expo-crypto';
import { getMonthRange } from '@/src/lib/dates';

export interface BudgetWithSpent extends Budget {
  categoryName?: string;
  categoryColor?: string;
  categoryIcon?: string;
  spentMinor: number;
  percentage: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export async function getBudgetsForMonth(monthKey: string): Promise<BudgetWithSpent[]> {
  const { start, end } = getMonthRange(monthKey);

  // 1. Get all budgets active for this month
  const budgetRows = await db
    .select({
      budget: budgets,
      category: categories,
    })
    .from(budgets)
    .leftJoin(categories, eq(budgets.categoryId, categories.id));

  // 2. Fetch spending for each budget
  const results: BudgetWithSpent[] = [];

  for (const row of budgetRows) {
    const { budget, category } = row;

    let spentQuery;
    if (budget.categoryId) {
      // Category specific budget
      spentQuery = await db
        .select({
          total: sql<number>`COALESCE(SUM(${expenses.amountMinor}), 0)`,
        })
        .from(expenses)
        .where(
          and(
            isNull(expenses.deletedAt),
            eq(expenses.categoryId, budget.categoryId),
            between(expenses.localDate, start, end)
          )
        );
    } else {
      // Overall monthly budget
      spentQuery = await db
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
    }

    const spentMinor = Number(spentQuery[0]?.total ?? 0);
    const percentage = budget.amountMinor > 0
      ? Math.round((spentMinor / budget.amountMinor) * 100)
      : 0;

    let status: 'ok' | 'warning' | 'exceeded' = 'ok';
    if (percentage >= 100) {
      status = 'exceeded';
    } else if (percentage >= 80) {
      status = 'warning';
    }

    results.push({
      ...budget,
      categoryName: category?.name,
      categoryColor: category?.color,
      categoryIcon: category?.icon,
      spentMinor,
      percentage,
      status,
    });
  }

  return results;
}

export async function getOverallBudget(monthKey: string): Promise<BudgetWithSpent | null> {
  const all = await getBudgetsForMonth(monthKey);
  return all.find((b) => b.categoryId === null) ?? null;
}

export async function createBudget(
  data: Omit<InsertBudget, 'id'>
): Promise<void> {
  const id = Crypto.randomUUID();
  await db.insert(budgets).values({
    ...data,
    id,
  });
}

export async function updateBudget(
  id: string,
  data: Partial<Omit<InsertBudget, 'id'>>
): Promise<void> {
  await db.update(budgets).set(data).where(eq(budgets.id, id));
}

export async function deleteBudget(id: string): Promise<void> {
  await db.delete(budgets).where(eq(budgets.id, id));
}
