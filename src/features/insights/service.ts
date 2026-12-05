import { getCategoryTotals, getMonthSummary } from '@/src/features/expenses/queries';
import { getLocalDate, subtractMonths } from '@/src/lib/dates';
import { buildInsights, Insights, MonthFigures } from './analysis';

async function figures(monthKey: string): Promise<MonthFigures> {
  const s = await getMonthSummary(monthKey);
  return {
    month: monthKey,
    incomeMinor: s.incomeMinor,
    expenseMinor: s.expenseMinor,
    savingsRate: s.savingsRate,
  };
}

/** Loads everything the highlights need for the selected month. */
export async function loadInsights(monthKey: string): Promise<Insights> {
  const prevKey = subtractMonths(monthKey, 1);
  const current = await getCategoryTotals(monthKey);
  const previous = await getCategoryTotals(prevKey);
  const currentFigures = await figures(monthKey);
  const history: MonthFigures[] = [];
  for (let n = 5; n >= 0; n--) {
    history.push(await figures(subtractMonths(monthKey, n)));
  }
  return buildInsights({
    monthKey,
    todayKey: getLocalDate(),
    current,
    previous,
    currentFigures,
    history,
  });
}
