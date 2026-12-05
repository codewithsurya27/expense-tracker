import type { CategorySpendSummary } from '@/src/features/expenses/queries';

export interface MonthFigures {
  month: string;
  incomeMinor: number;
  expenseMinor: number;
  savingsRate: number;
}

export interface InsightInput {
  monthKey: string; // YYYY-MM
  todayKey: string; // YYYY-MM-DD
  current: CategorySpendSummary[];
  previous: CategorySpendSummary[];
  currentFigures: MonthFigures;
  history: MonthFigures[];
}

export interface CategoryMove {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  currentMinor: number;
  previousMinor: number;
  deltaMinor: number;
}

export interface Insights {
  spendMinor: number;
  previousSpendMinor: number;
  changePct: number | null;
  dailyAverageMinor: number | null;
  projectedMinor: number | null;
  topCategory: { name: string; color: string; sharePct: number } | null;
  moves: CategoryMove[];
  incomeMinor: number;
  savingsRate: number;
  savingsHistory: { month: string; rate: number }[];
}

function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

/** Turns raw totals into the numbers the Insights screen shows. Pure, so it is easy to check. */
export function buildInsights(input: InsightInput): Insights {
  const spendMinor = input.current.reduce((sum, c) => sum + c.totalMinor, 0);
  const previousSpendMinor = input.previous.reduce((sum, c) => sum + c.totalMinor, 0);
  const changePct =
    previousSpendMinor > 0 ? Math.round(((spendMinor - previousSpendMinor) / previousSpendMinor) * 100) : null;

  // Daily average uses the days so far for this month, or the full month if it is over.
  const todayMonth = input.todayKey.slice(0, 7);
  const isCurrent = input.monthKey === todayMonth;
  const isPast = input.monthKey < todayMonth;
  const days = daysInMonth(input.monthKey);
  const elapsed = isCurrent ? Number(input.todayKey.slice(8, 10)) : isPast ? days : 0;
  const dailyAverageMinor = elapsed > 0 ? Math.round(spendMinor / elapsed) : null;
  const projectedMinor = isCurrent && dailyAverageMinor !== null ? dailyAverageMinor * days : null;

  const top = [...input.current].sort((a, b) => b.totalMinor - a.totalMinor)[0];
  const topCategory =
    top && top.totalMinor > 0 && spendMinor > 0
      ? { name: top.name, color: top.color, sharePct: Math.round((top.totalMinor / spendMinor) * 100) }
      : null;

  const prevById = new Map(input.previous.map((c) => [c.categoryId, c]));
  const curById = new Map(input.current.map((c) => [c.categoryId, c]));
  const ids = Array.from(new Set([...Array.from(prevById.keys()), ...Array.from(curById.keys())]));
  const moves: CategoryMove[] = [];
  for (const id of ids) {
    const cur = curById.get(id);
    const prev = prevById.get(id);
    const base = (cur ?? prev)!;
    const currentMinor = cur?.totalMinor ?? 0;
    const previousMinor = prev?.totalMinor ?? 0;
    const deltaMinor = currentMinor - previousMinor;
    if (deltaMinor !== 0) {
      moves.push({
        categoryId: id,
        name: base.name,
        color: base.color,
        icon: base.icon,
        currentMinor,
        previousMinor,
        deltaMinor,
      });
    }
  }
  moves.sort((a, b) => Math.abs(b.deltaMinor) - Math.abs(a.deltaMinor));

  return {
    spendMinor,
    previousSpendMinor,
    changePct,
    dailyAverageMinor,
    projectedMinor,
    topCategory,
    moves: moves.slice(0, 4),
    incomeMinor: input.currentFigures.incomeMinor,
    savingsRate: input.currentFigures.savingsRate,
    savingsHistory: input.history.map((h) => ({ month: h.month, rate: h.savingsRate })),
  };
}
