import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import type { InferSelectModel, InferInsertModel } from 'drizzle-orm';

/**
 * Categories table
 */
export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
  type: text('type', { enum: ['expense', 'income'] }).notNull().default('expense'),
  sortOrder: integer('sort_order').notNull().default(0),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

/**
 * Expenses table
 */
export const expenses = sqliteTable(
  'expenses',
  {
    id: text('id').primaryKey(),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull().default('INR'),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    note: text('note').default(''),
    localDate: text('local_date').notNull(), // YYYY-MM-DD
    occurredAt: text('occurred_at').notNull(), // ISO UTC
    paymentMethod: text('payment_method', {
      enum: ['cash', 'card', 'upi', 'bank', 'other'],
    })
      .notNull()
      .default('cash'),
    recurringId: text('recurring_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'), // soft delete
  },
  (table) => ({
    localDateIdx: index('idx_expenses_local_date').on(table.localDate),
    categoryLocalDateIdx: index('idx_expenses_category_local_date').on(
      table.categoryId,
      table.localDate
    ),
  })
);

/**
 * Budgets table
 */
export const budgets = sqliteTable('budgets', {
  id: text('id').primaryKey(),
  categoryId: text('category_id').references(() => categories.id), // null = overall monthly budget
  period: text('period').notNull().default('monthly'),
  amountMinor: integer('amount_minor').notNull(),
  currency: text('currency').notNull().default('INR'),
  startMonth: text('start_month').notNull(), // YYYY-MM
});

/**
 * Recurring rules table
 */
export const recurringRules = sqliteTable('recurring_rules', {
  id: text('id').primaryKey(),
  amountMinor: integer('amount_minor').notNull(),
  currency: text('currency').notNull().default('INR'),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id),
  note: text('note').default(''),
  paymentMethod: text('payment_method', {
    enum: ['cash', 'card', 'upi', 'bank', 'other'],
  })
    .notNull()
    .default('cash'),
  frequency: text('frequency', {
    enum: ['daily', 'weekly', 'monthly', 'yearly'],
  }).notNull(),
  nextRunDate: text('next_run_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date'), // YYYY-MM-DD optional
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

/**
 * Settings key-value table
 */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

// Infer types
export type Category = InferSelectModel<typeof categories>;
export type InsertCategory = InferInsertModel<typeof categories>;

export type Expense = InferSelectModel<typeof expenses>;
export type InsertExpense = InferInsertModel<typeof expenses>;

export type Budget = InferSelectModel<typeof budgets>;
export type InsertBudget = InferInsertModel<typeof budgets>;

export type RecurringRule = InferSelectModel<typeof recurringRules>;
export type InsertRecurringRule = InferInsertModel<typeof recurringRules>;

export type Setting = InferSelectModel<typeof settings>;
export type InsertSetting = InferInsertModel<typeof settings>;
