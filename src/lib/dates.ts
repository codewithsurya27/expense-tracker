import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  addMonths as dateFnsAddMonths,
  subMonths as dateFnsSubMonths,
  subMonths,
} from 'date-fns';

/**
 * Returns current date in YYYY-MM-DD local format.
 */
export function getLocalDate(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function toLocalDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Returns YYYY-MM string for a given Date.
 */
export function getMonthKey(date: Date = new Date()): string {
  return format(date, 'yyyy-MM');
}

/**
 * Returns start of the month Date in local time.
 */
export function getMonthStart(monthKey: string): Date {
  const [year, month] = monthKey.split('-').map(Number);
  return startOfMonth(new Date(year, month - 1, 1));
}

/**
 * Returns end of the month Date in local time.
 */
export function getMonthEnd(monthKey: string): Date {
  const [year, month] = monthKey.split('-').map(Number);
  return endOfMonth(new Date(year, month - 1, 1));
}

/**
 * Returns start and end strings in YYYY-MM-DD for SQL queries.
 */
export function getMonthRange(monthKey: string): { start: string; end: string } {
  const [year, month] = monthKey.split('-').map(Number);
  const start = startOfMonth(new Date(year, month - 1, 1));
  const end = endOfMonth(new Date(year, month - 1, 1));
  return {
    start: format(start, 'yyyy-MM-dd'),
    end: format(end, 'yyyy-MM-dd'),
  };
}

export function addMonths(monthKey: string, n: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return format(dateFnsAddMonths(date, n), 'yyyy-MM');
}

export function subtractMonths(monthKey: string, n: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return format(dateFnsSubMonths(date, n), 'yyyy-MM');
}

export function formatMonthDisplay(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return format(new Date(year, month - 1, 1), 'MMMM yyyy');
}

export function getLast6Months(): string[] {
  const now = new Date();
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const target = subMonths(now, i);
    months.push(format(target, 'yyyy-MM'));
  }
  return months;
}

export function isToday(localDateStr: string): boolean {
  return localDateStr === getLocalDate();
}

export function parseLocalDate(localDateStr: string): Date {
  const [year, month, day] = localDateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}
