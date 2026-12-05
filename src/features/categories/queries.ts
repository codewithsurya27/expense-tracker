import { db } from '@/src/db/client';
import { categories, Category, InsertCategory } from '@/src/db/schema';
import { eq, asc } from 'drizzle-orm';
import * as Crypto from 'expo-crypto';

export async function getAllCategories(): Promise<Category[]> {
  return await db
    .select()
    .from(categories)
    .where(eq(categories.isArchived, false))
    .orderBy(asc(categories.sortOrder));
}

export async function getAllCategoriesIncludingArchived(): Promise<Category[]> {
  return await db
    .select()
    .from(categories)
    .orderBy(asc(categories.sortOrder));
}

export async function getCategoryById(id: string): Promise<Category | undefined> {
  const res = await db.select().from(categories).where(eq(categories.id, id));
  return res[0];
}

export async function createCategory(
  data: Omit<InsertCategory, 'id' | 'createdAt'>
): Promise<Category> {
  const id = Crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const newCat = {
    ...data,
    id,
    createdAt,
  };
  await db.insert(categories).values(newCat);
  return (await getCategoryById(id))!;
}

export async function updateCategory(
  id: string,
  data: Partial<InsertCategory>
): Promise<void> {
  await db.update(categories).set(data).where(eq(categories.id, id));
}

export async function archiveCategory(id: string): Promise<void> {
  await db.update(categories).set({ isArchived: true }).where(eq(categories.id, id));
}

export async function reorderCategories(ids: string[]): Promise<void> {
  for (let index = 0; index < ids.length; index++) {
    await db
      .update(categories)
      .set({ sortOrder: index + 1 })
      .where(eq(categories.id, ids[index]));
  }
}
