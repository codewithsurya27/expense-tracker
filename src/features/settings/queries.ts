import { db } from '@/src/db/client';
import { settings } from '@/src/db/schema';
import { eq } from 'drizzle-orm';

export async function getSetting(key: string): Promise<string | null> {
  const res = await db.select().from(settings).where(eq(settings.key, key));
  return res[0]?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const existing = await getSetting(key);
  if (existing !== null) {
    await db.update(settings).set({ value }).where(eq(settings.key, key));
  } else {
    await db.insert(settings).values({ key, value });
  }
}

export async function getDefaultCurrency(): Promise<string> {
  const stored = await getSetting('default_currency');
  return stored || 'INR';
}

export async function setDefaultCurrency(currency: string): Promise<void> {
  await setSetting('default_currency', currency);
}

export async function getAppLockEnabled(): Promise<boolean> {
  const stored = await getSetting('app_lock_enabled');
  return stored === 'true';
}

export async function setAppLockEnabled(enabled: boolean): Promise<void> {
  await setSetting('app_lock_enabled', enabled ? 'true' : 'false');
}

export async function getFirstDayOfWeek(): Promise<0 | 1> {
  const stored = await getSetting('first_day_of_week');
  return stored === '1' ? 1 : 0; // 0 = Sunday, 1 = Monday
}

export async function setFirstDayOfWeek(day: 0 | 1): Promise<void> {
  await setSetting('first_day_of_week', String(day));
}
