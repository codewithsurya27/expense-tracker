import { db } from '@/src/db/client';
import {
  recurringRules,
  expenses,
  RecurringRule,
  InsertRecurringRule,
  InsertExpense,
} from '@/src/db/schema';
import { eq, and, lte } from 'drizzle-orm';
import * as Crypto from 'expo-crypto';
import { getLocalDate } from '@/src/lib/dates';
import { addDays, addWeeks, addMonths, addYears, format, parseISO } from 'date-fns';

function advanceDate(dateStr: string, frequency: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  let nextDate: Date;
  switch (frequency) {
    case 'daily':
      nextDate = addDays(date, 1);
      break;
    case 'weekly':
      nextDate = addWeeks(date, 1);
      break;
    case 'monthly':
      nextDate = addMonths(date, 1);
      break;
    case 'yearly':
      nextDate = addYears(date, 1);
      break;
    default:
      nextDate = addMonths(date, 1);
  }
  return format(nextDate, 'yyyy-MM-dd');
}

/**
 * Materializes recurring expenses idempotently up to today's local date.
 * Runs seamlessly on app start.
 */
export async function materializeRecurring(): Promise<number> {
  const today = getLocalDate();
  let createdCount = 0;

  // Find all active rules where next_run_date <= today
  const activeRules = await db
    .select()
    .from(recurringRules)
    .where(
      and(
        eq(recurringRules.isActive, true),
        lte(recurringRules.nextRunDate, today)
      )
    );

  for (const rule of activeRules) {
    let currentRunDate = rule.nextRunDate;

    while (currentRunDate <= today) {
      if (rule.endDate && currentRunDate > rule.endDate) {
        await db
          .update(recurringRules)
          .set({ isActive: false })
          .where(eq(recurringRules.id, rule.id));
        break;
      }

      // Check if an expense with this recurring_id and local_date already exists (idempotency)
      const existing = await db
        .select()
        .from(expenses)
        .where(
          and(
            eq(expenses.recurringId, rule.id),
            eq(expenses.localDate, currentRunDate)
          )
        );

      if (existing.length === 0) {
        const now = new Date().toISOString();
        const newExpense: InsertExpense = {
          id: Crypto.randomUUID(),
          amountMinor: rule.amountMinor,
          currency: rule.currency,
          categoryId: rule.categoryId,
          note: rule.note ?? 'Recurring Expense',
          localDate: currentRunDate,
          occurredAt: `${currentRunDate}T09:00:00.000Z`,
          paymentMethod: rule.paymentMethod,
          recurringId: rule.id,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await db.insert(expenses).values(newExpense);
        createdCount++;
      }

      currentRunDate = advanceDate(currentRunDate, rule.frequency);
    }

    // Update rule's next_run_date to future
    await db
      .update(recurringRules)
      .set({ nextRunDate: currentRunDate })
      .where(eq(recurringRules.id, rule.id));
  }

  return createdCount;
}

export async function getRecurringRules(): Promise<RecurringRule[]> {
  return await db.select().from(recurringRules);
}

export async function createRecurringRule(
  data: Omit<InsertRecurringRule, 'id'>
): Promise<void> {
  const id = Crypto.randomUUID();
  await db.insert(recurringRules).values({
    ...data,
    id,
  });
}

export async function updateRecurringRule(
  id: string,
  data: Partial<Omit<InsertRecurringRule, 'id'>>
): Promise<void> {
  await db.update(recurringRules).set(data).where(eq(recurringRules.id, id));
}

export async function deactivateRecurringRule(id: string): Promise<void> {
  await db.update(recurringRules).set({ isActive: false }).where(eq(recurringRules.id, id));
}
